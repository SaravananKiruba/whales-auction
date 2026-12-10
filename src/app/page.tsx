"use client";

import { useCallback, useEffect, useState } from "react";

import type { SeasonListResponse } from "@/lib/season-types";

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Home() {
  const [data, setData] = useState<SeasonListResponse | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/seasons", { cache: "no-store" });

      if (!response.ok) throw new Error("Failed to load seasons");

      setData((await response.json()) as SeasonListResponse);
      setError("");
    } catch {
      setError("Unable to reach the auction database. Retrying…");
    }
  }, []);

  useEffect(() => {
    const initial = setTimeout(load, 0);
    const timer = setInterval(load, 5000);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [load]);

  const active = data?.seasons.find(
    (season) => season.season === data.activeSeason,
  );

  return (
    <main className="min-h-screen bg-[#060a14] text-white">
      <header className="border-b border-white/10 bg-[#0a1020]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-yellow-400 text-xl font-black text-slate-950">
              W
            </div>
            <div>
              <h1 className="text-xl font-black tracking-wide text-yellow-400 sm:text-2xl">
                WHALES AUCTION
              </h1>
              <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                One season-isolated system · newest season editable, older
                seasons locked
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href="/live"
              target="_blank"
              className="rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-500"
            >
              LIVE SCREEN
            </a>
            <a
              href="/teams"
              className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-500"
            >
              TEAM SQUADS
            </a>
            <a
              href="/admin"
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-bold text-slate-200 transition hover:border-yellow-400"
            >
              ADMIN
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            {error}
          </div>
        )}

        {active && (
          <section className="rounded-3xl border border-yellow-400/30 bg-gradient-to-br from-yellow-500/10 via-[#111b2e] to-[#0a1120] p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.25em] text-yellow-400">
                  Current season
                </p>
                <h2 className="mt-2 text-4xl font-black sm:text-5xl">
                  SEASON {active.season}
                </h2>
                <p className="mt-2 text-sm text-slate-400">
                  Editable and resettable · {active.teams} teams ·{" "}
                  {active.players} players
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <MiniStat label="Sold" value={active.sold} />
                <MiniStat label="Available" value={active.available} />
                <MiniStat label="Bids" value={active.bids} />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="/live"
                target="_blank"
                className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-500"
              >
                OPEN LIVE SCREEN
              </a>
              <a
                href="/history"
                className="rounded-xl bg-yellow-400 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-yellow-300"
              >
                BID HISTORY
              </a>
              <a
                href="/admin/bidding"
                className="rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                BID CONTROL
              </a>
            </div>
          </section>
        )}

        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-black sm:text-3xl">ALL SEASONS</h2>
              <p className="mt-1 text-sm text-slate-400">
                Every season is isolated. Past seasons can be viewed but never
                edited, undone or reset.
              </p>
            </div>
            <a
              href="/admin"
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:border-yellow-400"
            >
              SEASON MANAGER
            </a>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(data?.seasons ?? []).map((season) => {
              const isActive = season.season === data?.activeSeason;

              return (
                <article
                  key={season.season}
                  className={`rounded-2xl border p-5 ${
                    isActive
                      ? "border-yellow-400/50 bg-[#131e33]"
                      : "border-white/10 bg-[#0d1526]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
                        {isActive ? "Active · editable" : "Archived · read-only"}
                      </p>
                      <h3 className="mt-1 text-2xl font-black">
                        SEASON {season.season}
                      </h3>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-[10px] font-black ${
                        isActive
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-slate-700 text-slate-300"
                      }`}
                    >
                      {isActive ? "LIVE" : "LOCKED"}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <MiniStat label="Teams" value={season.teams} />
                    <MiniStat label="Players" value={season.players} />
                    <MiniStat label="Sold" value={season.sold} />
                  </div>

                  <div className="mt-3 flex justify-between text-xs text-slate-400">
                    <span>{season.bids} bids</span>
                    <span>{season.totalSpent} points spent</span>
                  </div>

                  <p className="mt-2 text-[11px] text-slate-500">
                    Last activity: {formatDate(season.latestActivity)}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <a
                      href={`/live?season=${season.season}`}
                      className="rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-red-500"
                    >
                      Live
                    </a>
                    <a
                      href={`/history?season=${season.season}`}
                      className="rounded-lg bg-yellow-400 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-yellow-300"
                    >
                      Bids
                    </a>
                    <a
                      href={`/teams?season=${season.season}`}
                      className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 transition hover:border-yellow-400"
                    >
                      Squads
                    </a>
                  </div>
                </article>
              );
            })}
          </div>

          {data && data.seasons.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/15 bg-[#0d1526] p-10 text-center">
              <p className="text-lg font-bold">No seasons yet</p>
              <p className="mt-2 text-sm text-slate-400">
                Open the season manager to migrate the old archive or start
                Season 14.
              </p>
              <a
                href="/admin"
                className="mt-5 inline-block rounded-xl bg-yellow-400 px-5 py-3 text-sm font-bold text-slate-950"
              >
                OPEN SEASON MANAGER
              </a>
            </div>
          )}
        </section>

        <footer className="border-t border-white/10 py-5 text-center text-xs tracking-wide text-slate-600">
          WHALES AUCTION · SEASON-ISOLATED BIDS · ARCHIVED SEASONS ARE READ-ONLY
        </footer>
      </div>
    </main>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-slate-950/50 p-3">
      <p className="text-[10px] uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-1 text-xl font-black text-yellow-400">{value}</p>
    </div>
  );
}
