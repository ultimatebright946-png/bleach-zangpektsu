import React from 'react';
import { createRoot } from 'react-dom/client';

import {
  ShieldCheck,
  Users,
  Flag,
  Wallet,
  Headset,
  Activity,
  Settings,
  Search,
  Bell,
  ChevronRight,
  Server,
  RefreshCw,
  LogOut,
  ShoppingBag,
  TrendingUp,
  Receipt
} from 'lucide-react';

import CreatorLogin from './CreatorLogin';
import './style.css';

const API_URL = (
  import.meta.env.VITE_API_URL ||
  'https://bleach-zangpektsu.onrender.com'
).replace(/\/+$/, '');

const TOKEN_KEY = 'byroxia_creator_token';

const nav = [
  ['Overview', Activity],
  ['Users', Users],
  ['Reports', Flag],
  ['Moderation', ShieldCheck],
  ['Support', Headset],
  ['Payments (view only)', Wallet],
  ['Audit log', ShieldCheck],
  ['Settings', Settings]
];

function formatNumber(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return '0';
  }

  return number.toLocaleString('en-NG');
}

function formatNaira(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return '₦0';
  }

  return `₦${number.toLocaleString('en-NG', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  })}`;
}

function formatDate(value) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return date.toLocaleString('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
}

function StatusBadge({ status }) {
  const value = String(status || 'unknown').toLowerCase();

  const color =
    value === 'success' ||
    value === 'completed' ||
    value === 'paid'
      ? 'd0'
      : value === 'pending'
      ? 'd1'
      : 'd2';

  return (
    <span className="scope">
      <span className={`dot ${color}`} />
      {String(status || 'Unknown').toUpperCase()}
    </span>
  );
}

function App() {
  const [authenticated, setAuthenticated] =
    React.useState(false);

  const [authChecking, setAuthChecking] =
    React.useState(true);

  const [creator, setCreator] = React.useState(null);

  const [active, setActive] =
    React.useState('Overview');

  const [apiStatus, setApiStatus] =
    React.useState({
      state: 'checking',
      message: 'Checking backend connection...'
    });

  const [apiInfo, setApiInfo] = React.useState(null);

  const [overview, setOverview] = React.useState(null);

  const [overviewStatus, setOverviewStatus] =
    React.useState({
      state: 'loading',
      message: 'Waiting for the overview API...'
    });

  const [refreshing, setRefreshing] =
    React.useState(false);

  // Verify the saved Creator session.
  React.useEffect(() => {
    let cancelled = false;

    async function verifySession() {
      const token = sessionStorage.getItem(TOKEN_KEY);

      if (!token) {
        if (!cancelled) {
          setAuthenticated(false);
          setAuthChecking(false);
        }

        return;
      }

      try {
        const response = await fetch(
          `${API_URL}/admin/auth/me`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: 'application/json'
            }
          }
        );

        const data = await response.json();

        if (!response.ok || !data.authenticated) {
          throw new Error('Creator session expired');
        }

        if (!cancelled) {
          setCreator(data.creator || null);
          setAuthenticated(true);
        }
      } catch (error) {
        console.warn(
          'Creator session verification failed:',
          error
        );

        sessionStorage.removeItem(TOKEN_KEY);

        if (!cancelled) {
          setAuthenticated(false);
          setCreator(null);
        }
      } finally {
        if (!cancelled) {
          setAuthChecking(false);
        }
      }
    }

    verifySession();

    return () => {
      cancelled = true;
    };
  }, []);

  // Called by CreatorLogin after successful login.
  function handleLogin(creatorData) {
    setCreator(
      creatorData || {
        role: 'creator',
        name: 'Byroxia Creator'
      }
    );

    setAuthenticated(true);
  }

  // Logout and remove the current session token.
  function handleLogout() {
    sessionStorage.removeItem(TOKEN_KEY);

    setAuthenticated(false);
    setCreator(null);
    setOverview(null);
    setActive('Overview');
  }

  // Check backend health.
  const checkAPI = React.useCallback(async () => {
    setApiStatus({
      state: 'checking',
      message: 'Checking backend connection...'
    });

    try {
      const response = await fetch(`${API_URL}/health`, {
        method: 'GET',
        headers: {
          Accept: 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(
          `Backend returned HTTP ${response.status}`
        );
      }

      const data = await response.json();

      if (data.ok !== true) {
        throw new Error('Health check was unsuccessful');
      }

      setApiInfo(data);

      setApiStatus({
        state: 'online',
        message: 'Backend API is online'
      });
    } catch (error) {
      console.error('Backend health error:', error);

      setApiInfo(null);

      setApiStatus({
        state: 'offline',
        message:
          'Backend is waking up or currently unavailable.'
      });
    }
  }, []);

  // Load Creator overview using the authenticated token.
  const loadOverview = React.useCallback(async () => {
    const token = sessionStorage.getItem(TOKEN_KEY);

    if (!token) {
      setOverviewStatus({
        state: 'error',
        message: 'Creator session missing. Please log in again.'
      });

      return;
    }

    setOverviewStatus({
      state: 'loading',
      message: 'Loading payments and marketplace data...'
    });

    try {
      const response = await fetch(
        `${API_URL}/admin/overview`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json'
          }
        }
      );

      const data = await response.json();

      if (response.status === 401 ||
          response.status === 403) {
        sessionStorage.removeItem(TOKEN_KEY);

        setAuthenticated(false);
        setCreator(null);
        setOverview(null);

        throw new Error(
          'Your Creator session expired. Please log in again.'
        );
      }

      if (!response.ok || data.success !== true) {
        throw new Error(
          data.error ||
          `Overview API returned HTTP ${response.status}`
        );
      }

      setOverview(data.overview || null);

      setOverviewStatus({
        state: 'loaded',
        message: 'Creator overview updated successfully'
      });
    } catch (error) {
      console.error('Creator overview error:', error);

      setOverviewStatus({
        state: 'error',
        message:
          error.message ||
          'Could not load Creator overview.'
      });
    }
  }, []);

  // Load data after authentication and refresh periodically.
  React.useEffect(() => {
    if (!authenticated) return;

    checkAPI();
    loadOverview();

    const timer = setInterval(() => {
      checkAPI();
      loadOverview();
    }, 60000);

    return () => clearInterval(timer);
  }, [authenticated, checkAPI, loadOverview]);

  async function refreshDashboard() {
    setRefreshing(true);

    await Promise.allSettled([
      checkAPI(),
      loadOverview()
    ]);

    setRefreshing(false);
  }

  // Session verification screen.
  if (authChecking) {
    return (
      <div className="creator-login">
        <div className="creator-login-card">
          <div className="creator-login-logo">B</div>

          <p className="creator-login-label">
            BYROXIA TECHNOLOGY
          </p>

          <h1>Checking access</h1>

          <p className="creator-login-description">
            Verifying your Creator session...
          </p>
        </div>
      </div>
    );
  }

  // Never show the dashboard without authentication.
  if (!authenticated) {
    return <CreatorLogin onLogin={handleLogin} />;
  }

  const paymentData = overview?.payments || {};
  const marketplaceData = overview?.marketplace || {};

  const cards = [
    {
      label: 'Total payments',
      value: formatNumber(paymentData.total),
      note: `${formatNumber(paymentData.successful)} successful`,
      icon: Receipt
    },
    {
      label: 'NGN received',
      value: formatNaira(
        paymentData.successful_amount_ngn
      ),
      note: 'Successful payments only',
      icon: Wallet
    },
    {
      label: 'BTG sold',
      value: formatNumber(paymentData.successful_btg),
      note: 'From successful payments',
      icon: TrendingUp
    },
    {
      label: 'Marketplace orders',
      value: formatNumber(marketplaceData.total_orders),
      note: `${formatNumber(
        marketplaceData.active_products
      )} active products`,
      icon: ShoppingBag
    }
  ];

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="mark">◉</div>

          <div>
            <b>BYROXIA</b>
            <small>CONTROL CENTER</small>
          </div>
        </div>

        <div className="workspace">
          PLATFORM
          <span>● Secure</span>
        </div>

        {nav.map(([name, Icon]) => (
          <button
            key={name}
            className={`nav ${
              active === name ? 'selected' : ''
            }`}
            onClick={() => setActive(name)}
          >
            <Icon size={17} />

            {name}

            <ChevronRight size={14} />
          </button>
        ))}

        <div className="sidebar-bottom">
          <div className="avatar">C</div>

          <div>
            <b>{creator?.name || 'The Creator'}</b>
            <small>Authenticated Creator</small>
          </div>

          <button
            className="iconbtn"
            onClick={handleLogout}
            title="Logout"
            aria-label="Logout"
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <main className="main">
        <header>
          <div className="crumb">
            Byroxia <span>/</span> {active}
          </div>

          <div className="head-actions">
            <button className="iconbtn" title="Search">
              <Search size={18} />
            </button>

            <button
              className="iconbtn"
              title="Notifications"
            >
              <Bell size={18} />
            </button>

            <span className="pill">CREATOR CONTROL</span>
          </div>
        </header>

        <section className="welcome">
          <div>
            <div className="eyebrow">
              BYROXIA TECHNOLOGY
            </div>

            <h1>
              {active === 'Overview'
                ? 'Command center'
                : active}
            </h1>

            <p>
              Manage the ecosystem with verified roles,
              scoped permissions, and traceable actions.
            </p>
          </div>

          <div className="secure">
            <ShieldCheck size={18} />
            Creator authenticated
          </div>
        </section>

        {/* Backend connection */}
        <section
          className="panel"
          style={{ marginBottom: '24px' }}
        >
          <div className="panelhead">
            <div>
              <h2>
                <Server
                  size={18}
                  style={{
                    display: 'inline',
                    marginRight: '8px',
                    verticalAlign: 'middle'
                  }}
                />

                Backend connection
              </h2>

              <p>{API_URL}</p>
            </div>

            <button
              className="iconbtn"
              onClick={refreshDashboard}
              title="Refresh dashboard"
              disabled={refreshing}
            >
              <RefreshCw
                size={18}
                style={{
                  animation: refreshing
                    ? 'spin 1s linear infinite'
                    : 'none'
                }}
              />
            </button>
          </div>

          <div
            className="role"
            style={{
              justifyContent: 'space-between',
              flexWrap: 'wrap'
            }}
          >
            <span>
              <span
                className={`dot ${
                  apiStatus.state === 'online'
                    ? 'd0'
                    : apiStatus.state === 'offline'
                    ? 'd2'
                    : 'd1'
                }`}
                style={{ marginRight: '10px' }}
              />

              <b>
                {apiStatus.state === 'online'
                  ? 'ONLINE'
                  : apiStatus.state === 'offline'
                  ? 'OFFLINE'
                  : 'CHECKING'}
              </b>
            </span>

            <span className="scope">
              {apiStatus.message}
            </span>
          </div>

          {apiInfo && (
            <div className="role">
              <span>Service</span>

              <span className="scope">
                {apiInfo.service || 'Byroxia API'}
              </span>
            </div>
          )}

          <div className="role">
            <span>Overview API</span>

            <span className="scope">
              {overviewStatus.message}
            </span>
          </div>
        </section>

        {/* Live overview cards */}
        <section className="cards">
          {cards.map(
            ({ label, value, note, icon: Icon }) => (
              <article className="card" key={label}>
                <div className="cardtop">
                  <span>{label}</span>
                  <Icon size={19} />
                </div>

                <strong>
                  {overviewStatus.state === 'loading' &&
                  !overview
                    ? '...'
                    : value}
                </strong>

                <small>{note}</small>
              </article>
            )
          )}
        </section>

        {/* Recent payments */}
        <section className="panel" style={{ marginTop: '24px' }}>
          <div className="panelhead">
            <div>
              <h2>Recent payments</h2>
              <p>Latest payment records · read only</p>
            </div>

            <span className="badge">PAYMENTS</span>
          </div>

          {overview?.recentPayments?.length > 0 ? (
            <div style={{ overflowX: 'auto' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  textAlign: 'left'
                }}
              >
                <thead>
                  <tr>
                    {[
                      'Reference',
                      'Amount',
                      'BTG',
                      'Status',
                      'Date'
                    ].map((heading) => (
                      <th
                        key={heading}
                        style={{
                          padding: '12px 10px',
                          opacity: 0.7,
                          fontSize: '12px'
                        }}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {overview.recentPayments.map(
                    (payment, index) => (
                      <tr key={
                        payment.provider_reference ||
                        `payment-${index}`
                      }>
                        <td style={{ padding: '12px 10px' }}>
                          {payment.provider_reference || '—'}
                        </td>

                        <td style={{ padding: '12px 10px' }}>
                          {formatNaira(payment.amount_ngn)}
                        </td>

                        <td style={{ padding: '12px 10px' }}>
                          {formatNumber(payment.btg_amount)}
                        </td>

                        <td style={{ padding: '12px 10px' }}>
                          <StatusBadge status={payment.status} />
                        </td>

                        <td style={{ padding: '12px 10px' }}>
                          {formatDate(payment.created_at)}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">
              <Wallet size={28} />

              <b>
                {overviewStatus.state === 'loading'
                  ? 'Loading payments...'
                  : 'No payment records to display'}
              </b>

              <span>
                {overviewStatus.state === 'error'
                  ? overviewStatus.message
                  : 'Payment records will appear here when available.'}
              </span>
            </div>
          )}
        </section>

        {/* Recent marketplace orders */}
        <section className="panel" style={{ marginTop: '24px' }}>
          <div className="panelhead">
            <div>
              <h2>Marketplace orders</h2>
              <p>Recent orders · read only</p>
            </div>

            <span className="badge">MARKETPLACE</span>
          </div>

          {overview?.recentOrders?.length > 0 ? (
            <div style={{ overflowX: 'auto' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  textAlign: 'left'
                }}
              >
                <thead>
                  <tr>
                    {[
                      'Order',
                      'User ID',
                      'Product',
                      'Quantity',
                      'Total BTG',
                      'Status'
                    ].map((heading) => (
                      <th
                        key={heading}
                        style={{
                          padding: '12px 10px',
                          opacity: 0.7,
                          fontSize: '12px'
                        }}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {overview.recentOrders.map(
                    (order, index) => (
                      <tr key={order.id || `order-${index}`}>
                        <td style={{ padding: '12px 10px' }}>
                          #{order.id || '—'}
                        </td>

                        <td style={{ padding: '12px 10px' }}>
                          {order.user_id || '—'}
                        </td>

                        <td style={{ padding: '12px 10px' }}>
                          {order.product_id || '—'}
                        </td>

                        <td style={{ padding: '12px 10px' }}>
                          {formatNumber(order.quantity)}
                        </td>

                        <td style={{ padding: '12px 10px' }}>
                          {formatNumber(order.total_btg)}
                        </td>

                        <td style={{ padding: '12px 10px' }}>
                          <StatusBadge status={order.status} />
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">
              <ShoppingBag size={28} />

              <b>
                {overviewStatus.state === 'loading'
                  ? 'Loading marketplace orders...'
                  : 'No marketplace orders to display'}
              </b>

              <span>
                {overviewStatus.state === 'error'
                  ? overviewStatus.message
                  : 'Orders will appear here when available.'}
              </span>
            </div>
          )}
        </section>

        <section className="grid" style={{ marginTop: '24px' }}>
          <article className="panel">
            <div className="panelhead">
              <div>
                <h2>Access &amp; roles</h2>
                <p>Permission model overview</p>
              </div>

              <span className="badge">RBAC</span>
            </div>

            {[
              'Creator — full ownership',
              'Global Moderator — community scope',
              'RPG Moderator — game scope',
              'Support Moderator — ticket scope',
              'Website Moderator — content scope'
            ].map((role, index) => (
              <div className="role" key={role}>
                <span className={`dot d${index}`} />

                <span>{role}</span>

                <span className="scope">
                  Permission setup required
                </span>
              </div>
            ))}
          </article>

          <article className="panel">
            <div className="panelhead">
              <div>
                <h2>Recent activity</h2>
                <p>Audit events will appear here</p>
              </div>

              <span className="badge">AUDIT</span>
            </div>

            <div className="empty">
              <ShieldCheck size={28} />

              <b>No connected audit feed</b>

              <span>
                The audit API has not been connected yet.
                Activity records will appear here once the
                backend supports them.
              </span>
            </div>
          </article>
        </section>

        <footer>
          BYROXIA × THE NARRATOR

          <span>
            Creator authenticated · Read-only overview
          </span>
        </footer>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <App />
);
