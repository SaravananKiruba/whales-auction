"use client";

import { useEffect, useMemo, useState } from "react";

import { categoryBadge, categoryColor } from "@/lib/season";
import type { BidHistoryPlayer } from "@/lib/season-types";
import { useSeasonSelection } from "@/lib/use-season";

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function History() {
  const {
    seasons,
    season,
    selectSeason,
    loading: seasonsLoading,
    error: seasonsError,
  } = useSeasonSelection();

  const [history, setHistory] = useState<{
    season: number;
    players: BidHistoryPlayer[];
  } | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [connected, setConnected] = useState(true);

  useEffect(() => {
    if (!season) return;

    const targetSeason = season;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function tick() {
      try {
        const response = await fetch(`/api/seasons/${targetSeason}/history`, {
          cache: "no-store",
        });

        if (!response.ok) throw new Error("bad response");

        const data = (await response.json()) as {
          players: BidHistoryPlayer[];
        };

        if (!active) return;

        setHistory({ season: targetSeason, players: data.players });
        setConnected(true);

        setSelectedId((current) => {
          if (current && data.players.some((p) => p.id === current)) {
            return current;
          }
          return data.players[0]?.id ?? null;
        });
      } catch {
        if (active) setConnected(false);
      }

      if (active) {
        timer = setTimeout(tick, 2000);
      }
    }

    timer = setTimeout(tick, 0);

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [season]);

  const players = useMemo(
    () => (history?.season === season ? history.players : []),
    [history, season],
  );
  const loaded = history?.season === season;

  const currentSeason = seasons.find((row) => row.season === season);
  const editable = currentSeason?.editable ?? true;

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();

    if (!term) return players;

    return players.filter(
      (player) =>
        player.playerName.toLowerCase().includes(term) ||
        String(player.playerNumber).includes(term) ||
        player.category.toLowerCase().includes(term),
    );
  }, [players, query]);

  const selected =
    players.find((player) => player.id === selectedId) ?? filtered[0] ?? null;

  const uniqueTeams = selected
    ? new Set(selected.bids.map((bid) => bid.team.id)).size ||
      (selected.purchase ? 1 : 0)
    : 0;

  const firstBid = selected?.bids[0];
  const highestBid =
    selected && selected.bids.length > 0
      ? selected.bids.reduce((best, bid) =>
          bid.amount > best.amount ? bid : best,
        )
      : null;

  const opening = firstBid?.amount ?? selected?.purchase?.points ?? 0;
  const highest = highestBid?.amount ?? selected?.purchase?.points ?? 0;

  return (
    <main className="min-h-screen bg-[#060a14] text-white">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-8">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-yellow-400 sm:text-4xl">
            BID HISTORY
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            WHALES {season ? `SEASON ${season}` : ""} · every bid, every team,
            every player
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={season ?? ""}
            onChange={(event) => selectSeason(Number(event.target.value))}
            disabled={seasonsLoading || seasons.length === 0}
            className="rounded-full border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-200 outline-none focus:border-yellow-400"
          >
            {seasons.map((row) => (
              <option key={row.season} value={row.season}>
                Season {row.season} · {row.editable ? "Active" : "Archived"}
              </option>
            ))}
            {seasons.length === 0 && <option value="">No seasons</option>}
          </select>

          <a
            href={`/live?season=${season ?? ""}`}
            className="rounded-full border border-slate-700 bg-slate-900/70 px-4 py-2 text-xs font-bold text-slate-300 transition hover:border-yellow-400"
          >
            LIVE SCREEN
          </a>
          <a
            href="/admin/bidding"
            className="rounded-full border border-slate-700 bg-slate-900/70 px-4 py-2 text-xs font-bold text-slate-300 transition hover:border-yellow-400"
          >
            BID CONTROL
          </a>
          <span
            className={`rounded-full px-4 py-2 text-xs font-bold ${
              editable
                ? connected
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-slate-700 text-slate-300"
                : "bg-slate-700 text-slate-300"
            }`}
          >
            {editable
              ? connected
                ? "● LIVE DATA"
                : "RECONNECTING"
              : "ARCHIVED · READ-ONLY"}
          </span>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-5 lg:px-8">
        <section className="lg:col-span-2">
          <div className="rounded-2xl border border-white/10 bg-[#0d1526] p-4">
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search player, number or category"
              className="w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-yellow-400"
            />

            {seasonsError && (
              <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                {seasonsError}
              </p>
            )}

            <div className="mt-4 max-h-[70vh] space-y-2 overflow-y-auto pr-1">
              {filtered.map((player) => {
                const isActive = selected?.id === player.id;

                return (
                  <button
                    key={player.id}
                    onClick={() => setSelectedId(player.id)}
                    className={`w-full rounded-xl border px-4 py-3 text-left transition ${
                      isActive
                        ? "border-yellow-400/50 bg-yellow-400/10"
                        : "border-white/5 bg-slate-950/40 hover:border-slate-600"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold">
                        <span className="text-slate-500">
                          #{player.playerNumber}
                        </span>{" "}
                        {player.playerName}
                      </p>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${categoryBadge(
                          player.category,
                        )}`}
                      >
                        {player.category}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                      <span>{player.bidCount} bids</span>
                      <span>{player.teamCount} teams</span>
                      <span
                        className={
                          player.status === "SOLD"
                            ? "font-bold text-emerald-400"
                            : player.status === "UNSOLD"
                              ? "font-bold text-orange-400"
                              : "text-slate-500"
                        }
                      >
                        {player.status}
                      </span>
                      {player.purchase && (
                        <span className="font-bold text-yellow-400">
                          {player.purchase.points} pts
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}

              {loaded && filtered.length === 0 && (
                <p className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-slate-500">
                  No bid history yet. Bids will appear here as soon as the
                  auction starts.
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="lg:col-span-3">
          {selected ? (
            <div className="rounded-2xl border border-white/10 bg-[#0d1526] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
                    Player #{selected.playerNumber}
                  </p>
                  <h2 className="mt-1 text-3xl font-black">
                    {selected.playerName}
                  </h2>
                  <p
                    className={`mt-1 text-sm font-bold ${categoryColor(
                      selected.category,
                    )}`}
                  >
                    {selected.category}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-xs uppercase tracking-wide text-slate-500">
                    Result
                  </p>
                  <p
                    className={`mt-1 text-xl font-black ${
                      selected.status === "SOLD"
                        ? "text-emerald-400"
                        : selected.status === "UNSOLD"
                          ? "text-orange-400"
                          : "text-slate-300"
                    }`}
                  >
                    {selected.status === "SOLD"
                      ? "SOLD"
                      : selected.status === "UNSOLD"
                        ? "UNSOLD"
                        : "IN PROGRESS"}
                  </p>
                  {selected.purchase && (
                    <p className="mt-1 text-sm text-slate-300">
                      {selected.purchase.team.teamName} ·{" "}
                      <span className="font-bold text-yellow-400">
                        {selected.purchase.points} pts
                      </span>
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MiniStat label="Bids" value={selected.bidCount} />
                <MiniStat label="Teams" value={uniqueTeams} />
                <MiniStat
                  label={selected.bidCount > 0 ? "Opening" : "Final"}
                  value={opening}
                />
                <MiniStat label="Highest" value={highest} highlight />
              </div>

              <div className="mt-6 overflow-hidden rounded-xl border border-white/10">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-950/60 text-[11px] uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">Team</th>
                      <th className="px-4 py-3 text-right">Bid</th>
                      <th className="px-4 py-3 text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.bids.map((bid) => {
                      const isWinning =
                        bid.isWinning ||
                        (selected.purchase && bid.id === highestBid?.id);

                      return (
                        <tr
                          key={bid.id}
                          className={`border-t border-white/5 ${
                            isWinning ? "bg-yellow-400/10" : ""
                          }`}
                        >
                          <td className="px-4 py-3 text-slate-500">
                            {bid.sequence}
                          </td>
                          <td className="px-4 py-3 font-semibold">
                            {bid.team.teamName}
                            {isWinning && (
                              <span className="ml-2 text-xs font-bold text-yellow-400">
                                🏆 won
                              </span>
                            )}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-black ${
                              isWinning ? "text-yellow-400" : "text-white"
                            }`}
                          >
                            {bid.amount}
                          </td>
                          <td className="px-4 py-3 text-right text-xs text-slate-500">
                            {formatTime(bid.createdAt)}
                          </td>
                        </tr>
                      );
                    })}

                    {selected.bids.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-8 text-center text-slate-500"
                        >
                          {selected.purchase
                            ? `Season ${season} was migrated from the previous system. Final sale: ${selected.purchase.team.teamName} for ${selected.purchase.points} points. Bid-by-bid history is recorded from Season 14 onwards.`
                            : "No bids recorded for this player."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <p className="mt-3 text-xs text-slate-500">
                {selected.bidCount} bid(s) from {uniqueTeams} team(s)
                {selected.purchase
                  ? ` · final price ${selected.purchase.points} points`
                  : ""}
                .
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#0d1526] p-10 text-center text-slate-500">
              {loaded
                ? "No results for this season yet."
                : "Loading bid history…"}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function MiniStat({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-xl bg-slate-950/50 p-3">
      <p className="text-[10px] uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p
        className={`mt-1 text-2xl font-black ${
          highlight ? "text-yellow-400" : "text-white"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
