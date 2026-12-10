"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import type { SeasonListResponse } from "@/lib/season-types";

type MessageType = "success" | "error" | "info";

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminSeasons() {
  const router = useRouter();

  const [data, setData] = useState<SeasonListResponse | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<MessageType>("info");

  const load = useCallback(async () => {
    const response = await fetch("/api/seasons", { cache: "no-store" });

    if (!response.ok) throw new Error("Unable to load seasons");

    setData((await response.json()) as SeasonListResponse);
  }, []);

  useEffect(() => {
    fetch("/api/admin/me", { cache: "no-store" })
      .then((response) => response.json())
      .then((auth) => {
        if (!auth.authenticated) {
          router.replace("/admin/login");
          return;
        }

        void load().catch(() => {
          setMessageType("error");
          setMessage("Unable to load the season registry.");
        });
      })
      .catch(() => router.replace("/admin/login"));
  }, [load, router]);

  const active = data?.seasons.find(
    (season) => season.season === data.activeSeason,
  );

  const previousWithTeams = useMemo(
    () =>
      data?.seasons.find(
        (season) =>
          season.season < (data?.activeSeason ?? 0) && season.teams > 0,
      ) ?? null,
    [data],
  );

  const activeEmpty = !active || active.teams === 0 || active.players === 0;

  function show(type: MessageType, text: string) {
    setMessageType(type);
    setMessage(text);
  }

  async function post(url: string, body?: unknown) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(payload.message || "Request failed");
    }

    return payload;
  }

  async function copyRoster() {
    if (!active || !previousWithTeams) return;

    const confirmed = window.confirm(
      `Start Season ${active.season} with the ${previousWithTeams.teams} teams and ${previousWithTeams.players} players from Season ${previousWithTeams.season}?\n\nThis only copies teams and players. No bids or results are copied. Season ${previousWithTeams.season} stays read-only.`,
    );

    if (!confirmed) return;

    setBusy("copy");

    try {
      const result = await post(`/api/seasons/${active.season}/copy`, {
        sourceSeason: previousWithTeams.season,
      });
      show("success", result.message);
      await load();
    } catch (error) {
      show(
        "error",
        error instanceof Error ? error.message : "Unable to copy the roster",
      );
    } finally {
      setBusy(null);
    }
  }

  async function startNextSeason() {
    if (!active) return;

    const confirmed = window.confirm(
      `Create Season ${active.season + 1} from Season ${active.season}?\n\nSeason ${active.season} will immediately become read-only.`,
    );

    if (!confirmed) return;

    setBusy("next");

    try {
      const result = await post("/api/seasons/next");
      show("success", result.message);
      await load();
    } catch (error) {
      show(
        "error",
        error instanceof Error ? error.message : "Unable to start the next season",
      );
    } finally {
      setBusy(null);
    }
  }

  async function resetSeason() {
    if (!active) return;

    const first = window.confirm(
      `Reset Season ${active.season}?\n\nThis deletes every bid and result of Season ${active.season} and makes all its players available again. Teams and the player list are kept. Archived seasons are never affected.`,
    );

    if (!first) return;

    const second = window.confirm(
      `FINAL CONFIRMATION: reset all bids and results in Season ${active.season}?`,
    );

    if (!second) return;

    setBusy("reset");

    try {
      const result = await post(`/api/seasons/${active.season}/reset`);
      show("success", result.message);
      await load();
    } catch (error) {
      show(
        "error",
        error instanceof Error ? error.message : "Unable to reset the season",
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-[#080d19] text-white">
      <header className="border-b border-white/10 bg-[#0d1424]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-yellow-400 text-xl font-black text-slate-950">
              W
            </div>
            <div>
              <h1 className="text-xl font-black tracking-wide text-yellow-400 sm:text-2xl">
                SEASON MANAGER
              </h1>
              <p className="mt-1 text-xs font-medium tracking-wide text-slate-400 sm:text-sm">
                One system · newest season editable · past seasons locked
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/admin/bidding"
              className="rounded-xl bg-yellow-400 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-yellow-300"
            >
              BID CONTROL
            </a>
            <Link
              href="/"
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-bold text-slate-200 transition hover:border-yellow-400"
            >
              PUBLIC SITE
            </Link>
            <button
              onClick={handleLogout}
              className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-bold text-red-400 transition hover:bg-red-500 hover:text-white"
            >
              LOGOUT
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-7 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {message && (
          <div
            className={`rounded-xl border p-4 text-sm font-medium ${
              messageType === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : messageType === "error"
                  ? "border-red-500/30 bg-red-500/10 text-red-300"
                  : "border-slate-600 bg-slate-800 text-slate-300"
            }`}
          >
            {message}
          </div>
        )}

        {!data ? (
          <div className="rounded-2xl border border-white/10 bg-[#111b2e] p-8 text-center text-slate-400">
            Loading seasons…
          </div>
        ) : (
          <>
            <section className="rounded-2xl border border-yellow-400/30 bg-yellow-400/[0.04] p-5 sm:p-7">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-yellow-400">
                Active season · editable
              </p>
              <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-3xl font-black sm:text-4xl">
                    SEASON {data.activeSeason}
                  </h2>
                  <p className="mt-2 text-sm text-slate-400">
                    {active
                      ? `${active.teams} teams · ${active.players} players · ${active.sold} sold · ${active.bids} bids`
                      : "No roster yet"}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/live?season=${data.activeSeason}`}
                    target="_blank"
                    className="rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-500"
                  >
                    LIVE SCREEN
                  </a>
                  <a
                    href={`/history?season=${data.activeSeason}`}
                    className="rounded-xl bg-yellow-400 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-yellow-300"
                  >
                    BID HISTORY
                  </a>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-white/10 bg-[#111b2e] p-5 sm:p-7">
                <h3 className="text-lg font-bold">Season lifecycle</h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  The newest season is the only editable one. Starting a new
                  season copies the current teams and players into the next
                  season and locks the current one as a read-only archive.
                </p>

                {activeEmpty ? (
                  <div className="mt-5 rounded-xl border border-yellow-400/30 bg-yellow-400/10 p-4">
                    <p className="text-sm font-semibold text-yellow-200">
                      Season {data.activeSeason} has no roster yet.
                    </p>
                    {previousWithTeams ? (
                      <>
                        <p className="mt-1 text-xs text-slate-400">
                          Copy the teams and players from Season{" "}
                          {previousWithTeams.season} to get started. No results
                          are copied.
                        </p>
                        <button
                          onClick={copyRoster}
                          disabled={busy !== null}
                          className="mt-3 rounded-xl bg-yellow-400 px-4 py-2.5 text-xs font-black text-slate-950 transition hover:bg-yellow-300 disabled:opacity-50"
                        >
                          {busy === "copy"
                            ? "COPYING…"
                            : `COPY SEASON ${previousWithTeams.season} ROSTER`}
                        </button>
                      </>
                    ) : (
                      <a
                        href="/admin/bidding"
                        className="mt-3 inline-block rounded-xl bg-yellow-400 px-4 py-2.5 text-xs font-black text-slate-950"
                      >
                        ADD PLAYERS IN BID CONTROL
                      </a>
                    )}
                  </div>
                ) : (
                  <button
                    onClick={startNextSeason}
                    disabled={busy !== null}
                    className="mt-5 w-full rounded-xl bg-emerald-500 px-4 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                  >
                    {busy === "next"
                      ? "CREATING…"
                      : `START SEASON ${data.activeSeason + 1}`}
                  </button>
                )}

                <p className="mt-3 text-xs text-slate-500">
                  Season {data.activeSeason} is the only season that can be
                  edited, undone or reset.
                </p>
              </section>

              <section className="rounded-2xl border border-red-500/25 bg-red-500/[0.04] p-5 sm:p-7">
                <h3 className="text-lg font-bold text-red-300">
                  Reset active season
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  For testing. Deletes every bid and result in Season{" "}
                  {data.activeSeason}, sets every player back to available and
                  clears the live player. Teams and players are kept. No
                  archived season is ever touched.
                </p>
                <button
                  onClick={resetSeason}
                  disabled={busy !== null || activeEmpty}
                  className="mt-5 w-full rounded-xl border border-red-500/40 bg-red-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {busy === "reset"
                    ? "RESETTING…"
                    : `RESET SEASON ${data.activeSeason}`}
                </button>
                <p className="mt-3 text-xs text-slate-500">
                  Season 13 and any older season stay permanently read-only.
                </p>
              </section>
            </div>

            <section>
              <h3 className="mb-3 text-lg font-bold">All seasons</h3>

              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#111b2e]">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-slate-950/60 text-[11px] uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Season</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Teams</th>
                      <th className="px-4 py-3 text-right">Players</th>
                      <th className="px-4 py-3 text-right">Sold</th>
                      <th className="px-4 py-3 text-right">Bids</th>
                      <th className="px-4 py-3">Last activity</th>
                      <th className="px-4 py-3 text-right">Open</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.seasons.map((season) => (
                      <tr
                        key={season.season}
                        className="border-t border-white/5"
                      >
                        <td className="px-4 py-3 font-black">
                          Season {season.season}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-black ${
                              season.editable
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-slate-700 text-slate-300"
                            }`}
                          >
                            {season.editable ? "ACTIVE · EDITABLE" : "READ-ONLY"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">{season.teams}</td>
                        <td className="px-4 py-3 text-right">
                          {season.players}
                        </td>
                        <td className="px-4 py-3 text-right">{season.sold}</td>
                        <td className="px-4 py-3 text-right">{season.bids}</td>
                        <td className="px-4 py-3 text-xs text-slate-400">
                          {formatDate(season.latestActivity)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <a
                            href={`/live?season=${season.season}`}
                            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-yellow-400"
                          >
                            View
                          </a>
                        </td>
                      </tr>
                    ))}

                    {data.seasons.length === 0 && (
                      <tr>
                        <td
                          colSpan={8}
                          className="px-4 py-8 text-center text-slate-500"
                        >
                          No seasons yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        <footer className="border-t border-white/10 py-5 text-center text-xs tracking-wide text-slate-500">
          WHALES AUCTION · SEASON-ISOLATED TABLES · ARCHIVED SEASONS LOCKED
        </footer>
      </div>
    </main>
  );
}
