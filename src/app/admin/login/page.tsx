
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/** Where to land after signing in, e.g. /admin/login?next=/admin/bidding */
function nextPath() {
  if (typeof window === "undefined") return "/admin";
  const raw = new URLSearchParams(window.location.search).get("next");
  return raw && raw.startsWith("/") ? raw : "/admin";
}

export default function AdminLogin() {
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    async function checkLogin() {
      try {
        const response = await fetch("/api/admin/me", {
          cache: "no-store",
        });
        const data = await response.json();

        if (data.authenticated) {
          router.replace(nextPath());
          return;
        }
      } catch {
        setMessage("Unable to verify login status");
      }

      setChecking(false);
    }

    checkLogin();
  }, [router]);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Login failed");
        return;
      }

      router.replace(nextPath());
      router.refresh();
    } catch {
      setMessage("Unable to connect to server");
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <main className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
        Checking admin session...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 flex items-center justify-center p-5">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-8 shadow-xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-extrabold text-yellow-400">
            WHALES AUCTION
          </h1>

          <p className="mt-3 text-slate-400">
            Admin Login
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block mb-2 text-sm text-slate-300">
              Username
            </label>

            <input
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter admin username"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-yellow-400"
            />
          </div>

          <div>
            <label className="block mb-2 text-sm text-slate-300">
              Password
            </label>

            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-yellow-400"
            />
          </div>

          {message && (
            <p className="rounded-lg bg-red-950 p-3 text-sm text-red-300">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-yellow-500 p-3 font-bold text-black hover:bg-yellow-400 disabled:opacity-50"
          >
            {loading ? "SIGNING IN..." : "ADMIN LOGIN"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500">
          Authorized administrators only
        </p>
      </div>
    </main>
  );
}
