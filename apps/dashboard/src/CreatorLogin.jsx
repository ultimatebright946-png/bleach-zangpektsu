import React from 'react';
import { useState } from "react";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "https://bleach-zangpektsu.onrender.com";

export default function CreatorLogin({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(event) {
    event.preventDefault();

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/admin/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Login failed");
      }

      if (!data.token) {
        throw new Error("The server did not return a session token");
      }

      sessionStorage.setItem("byroxia_creator_token", data.token);

      onLogin(data.creator);
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Cannot connect to Byroxia API. Please try again."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="creator-login">
      <div className="creator-login-card">
        <div className="creator-login-logo">B</div>

        <p className="creator-login-label">
          BYROXIA TECHNOLOGY
        </p>

        <h1>Creator Access</h1>

        <p className="creator-login-description">
          Authenticate to access the Byroxia control system.
        </p>

        <form onSubmit={handleLogin}>
          <label htmlFor="creator-email">
            Creator Email
          </label>

          <input
            id="creator-email"
            type="email"
            autoComplete="username"
            placeholder="Enter your email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="creator-password">
            Password
          </label>

          <input
            id="creator-password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          {error && (
            <div className="creator-login-error">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
          >
            {loading ? "AUTHENTICATING..." : "ENTER SYSTEM"}
          </button>
        </form>

        <div className="creator-login-footer">
          <span>SECURE CREATOR TERMINAL</span>
          <span>BYROXIA © 2026</span>
        </div>
      </div>
    </main>
  );
}
