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
  LogOut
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

const cards = [
  {
    label: 'Open reports',
    value: '—',
    note: 'Moderation API not connected',
    icon: Flag
  },
  {
    label: 'Active users',
    value: '—',
    note: 'User service not connected',
    icon: Users
  },
  {
    label: 'Pending tickets',
    value: '—',
    note: 'Support API not connected',
    icon: Headset
  },
  {
    label: 'Payment review',
    value: '—',
    note: 'Read-only overview',
    icon: Wallet
  }
];

function App() {
  const [authenticated, setAuthenticated] = React.useState(false);
  const [authChecking, setAuthChecking] = React.useState(true);
  const [creator, setCreator] = React.useState(null);

  const [active, setActive] = React.useState('Overview');

  const [apiStatus, setApiStatus] = React.useState({
    state: 'checking',
    message: 'Checking backend connection...'
  });

  const [apiInfo, setApiInfo] = React.useState(null);

  // Verify the saved Creator session when the dashboard opens.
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
        const response = await fetch(`${API_URL}/admin/auth/me`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json'
          }
        });

        const data = await response.json();

        if (!response.ok || !data.authenticated) {
          throw new Error('Session expired');
        }

        if (!cancelled) {
          setCreator(data.creator || null);
          setAuthenticated(true);
        }
      } catch (error) {
        console.warn('Creator session verification failed:', error);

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

  // Called by CreatorLogin after successful authentication.
  function handleLogin(creatorData) {
    setCreator(creatorData || {
      role: 'creator',
      name: 'Byroxia Creator'
    });

    setAuthenticated(true);
  }

  // End the current Creator session.
  function handleLogout() {
    sessionStorage.removeItem(TOKEN_KEY);

    setAuthenticated(false);
    setCreator(null);
    setActive('Overview');
  }

  // Backend health check.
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
        throw new Error(
          'Backend health check did not confirm success'
        );
      }

      setApiInfo(data);

      setApiStatus({
        state: 'online',
        message: 'Backend API is online'
      });
    } catch (error) {
      console.error('Byroxia API connection error:', error);

      setApiInfo(null);

      setApiStatus({
        state: 'offline',
        message:
          'Could not connect. The backend may be waking up or unavailable.'
      });
    }
  }, []);

  React.useEffect(() => {
    if (!authenticated) return;

    checkAPI();

    const timer = setInterval(checkAPI, 60000);

    return () => clearInterval(timer);
  }, [authenticated, checkAPI]);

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

  // Do not render the dashboard without authentication.
  if (!authenticated) {
    return <CreatorLogin onLogin={handleLogin} />;
  }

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

            <button className="iconbtn" title="Notifications">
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

        {/* Backend connection status */}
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
              onClick={checkAPI}
              title="Check connection again"
              disabled={apiStatus.state === 'checking'}
            >
              <RefreshCw
                size={18}
                style={{
                  animation:
                    apiStatus.state === 'checking'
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
        </section>

        {/* Dashboard overview cards */}
        <section className="cards">
          {cards.map(
            ({ label, value, note, icon: Icon }) => (
              <article className="card" key={label}>
                <div className="cardtop">
                  <span>{label}</span>
                  <Icon size={19} />
                </div>

                <strong>{value}</strong>

                <small>{note}</small>
              </article>
            )
          )}
        </section>

        <section className="grid">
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
            Creator authenticated · Backend connection enabled
          </span>
        </footer>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <App />
);
