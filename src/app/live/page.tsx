"use client";

import { useEffect, useRef, useState } from "react";

import { categoryBadge, categoryColor } from "@/lib/season";
import type { SeasonSnapshot } from "@/lib/season-types";
import { useSeasonSelection } from "@/lib/use-season";

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function LiveAuction() {
  const {
    seasons,
    season,
    selectSeason,
    loading: seasonsLoading,
    error: seasonsError,
  } = useSeasonSelection();

  const [snapshotState, setSnapshot] = useState<SeasonSnapshot | null>(null);
  const [connected, setConnected] = useState(true);
  const [flashBidId, setFlashBidId] = useState<number | null>(null);
  const lastBidId = useRef<number | null>(null);

  const snapshot = snapshotState?.season === season ? snapshotState : null;

  useEffect(() => {
    if (!season) return;

    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function tick() {
      try {
        const response = await fetch(`/api/seasons/${season}/state`, {
          cache: "no-store",
        });

        if (!response.ok) throw new Error("bad response");

        const data = (await response.json()) as SeasonSnapshot;

        if (!active) return;

        setSnapshot(data);
        setConnected(true);
      } catch {
        if (active) setConnected(false);
      }

      if (active) {
        timer = setTimeout(tick, 1000);
      }
    }

    timer = setTimeout(tick, 0);

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [season]);

  useEffect(() => {
    const id = snapshot?.currentBid?.id ?? null;

    if (id !== lastBidId.current) {
      if (lastBidId.current !== null && id !== null) {
        setFlashBidId(id);
        lastBidId.current = id;
        const timer = setTimeout(() => setFlashBidId(null), 1500);
        return () => clearTimeout(timer);
      }

      lastBidId.current = id;
    }
  }, [snapshot?.currentBid?.id]);

  const currentPlayer = snapshot?.currentPlayer ?? null;
  const currentBid = snapshot?.currentBid ?? null;
  const reversedBids = snapshot ? [...snapshot.bids].reverse() : [];
  const isFlashing = currentBid && flashBidId === currentBid.id;
  const editable = snapshot?.editable ?? true;
  const label = snapshot?.label ?? (season ? `Season ${season}` : "Season");

  return (
    <main className="min-h-screen bg-[#060a14] text-white">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-8">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-yellow-400 sm:text-5xl">
            WHALES {label.toUpperCase()}
          </h1>
          <p className="mt-1 text-sm text-slate-400 sm:text-base">
            LIVE PLAYER AUCTION · BID BY BID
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
            href={`/history?season=${season ?? ""}`}
            className="rounded-full border border-slate-700 bg-slate-900/70 px-4 py-2 text-xs font-bold text-slate-300 transition hover:border-yellow-400"
          >
            BID HISTORY
          </a>

          <span
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${
              !editable
                ? "bg-slate-700 text-slate-200"
                : connected
                  ? "bg-red-600 text-white"
                  : "bg-slate-700 text-slate-300"
            }`}
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                !editable
                  ? "bg-slate-400"
                  : connected
                    ? "animate-pulse bg-white"
                    : "bg-slate-400"
              }`}
            />
            {!editable ? "ARCHIVED" : connected ? "LIVE" : "RECONNECTING"}
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {seasonsError && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            {seasonsError}
          </div>
        )}

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="TEAMS" value={snapshot?.stats.totalTeams ?? 0} />
          <Stat label="PLAYERS" value={snapshot?.stats.totalPlayers ?? 0} />
          <Stat label="SOLD" value={snapshot?.stats.soldPlayers ?? 0} />
          <Stat label="BIDS" value={snapshot?.stats.totalBids ?? 0} />
        </section>

        {currentPlayer ? (
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-5">
            <div className="relative overflow-hidden rounded-3xl border border-yellow-400/30 bg-gradient-to-br from-[#1b2740] via-[#111b2e] to-[#0a1120] p-6 sm:p-8 lg:col-span-3">
              <div className="absolute -right-16 -top-16 h-52 w-52 rounded-full bg-yellow-400/10 blur-3xl" />

              <div className="relative">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-black uppercase tracking-[0.2em] text-emerald-300">
                    ON THE BLOCK
                  </span>
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-bold ${categoryBadge(
                      currentPlayer.category,
                    )}`}
                  >
                    {currentPlayer.category}
                  </span>
                </div>

                <h2 className="mt-5 text-4xl font-black leading-tight sm:text-6xl">
                  {currentPlayer.playerName}
                </h2>
                <p className="mt-2 text-slate-400">
                  Player #{currentPlayer.playerNumber}
                </p>

                <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div
                    className={`rounded-2xl border p-5 transition-all duration-500 ${
                      isFlashing
                        ? "scale-[1.02] border-yellow-300 bg-yellow-400/15"
                        : "border-white/10 bg-slate-950/40"
                    }`}
                  >
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                      Current highest bid
                    </p>
                    <p
                      className={`mt-2 text-6xl font-black transition-colors ${
                        isFlashing ? "text-yellow-200" : "text-yellow-400"
                      }`}
                    >
                      {currentBid?.amount ?? 0}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-300">
                      {currentBid
                        ? `Leading: ${currentBid.teamName}`
                        : "Waiting for the opening bid"}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-5">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                      Bids placed
                    </p>
                    <p className="mt-2 text-6xl font-black text-white">
                      {snapshot?.bids.length ?? 0}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-300">
                      {new Set(snapshot?.bids.map((bid) => bid.team.id)).size}{" "}
                      team(s) involved
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-[#0d1526] p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-black">BID FEED</h3>
                <span className="text-xs text-slate-500">Newest first</span>
              </div>

              <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                {reversedBids.map((bid, index) => (
                  <div
                    key={bid.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-all ${
                      index === 0
                        ? "border-yellow-400/40 bg-yellow-400/10"
                        : "border-white/5 bg-slate-950/40"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-black ${
                          index === 0
                            ? "bg-yellow-400 text-slate-950"
                            : "bg-slate-800 text-slate-300"
                        }`}
                      >
                        {bid.sequence}
                      </span>
                      <div>
                        <p className="text-sm font-bold">{bid.team.teamName}</p>
                        <p className="text-[11px] text-slate-500">
                          {formatTime(bid.createdAt)}
                        </p>
                      </div>
                    </div>
                    <p className="text-xl font-black text-yellow-400">
                      {bid.amount}
                    </p>
                  </div>
                ))}

                {reversedBids.length === 0 && (
                  <p className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-slate-500">
                    Bidding is about to begin…
                  </p>
                )}
              </div>
            </div>
          </section>
        ) : (
          <section className="rounded-3xl border border-white/10 bg-[#0d1526] p-8 text-center sm:p-12">
            <p className="text-xs font-black uppercase tracking-[0.25em] text-slate-500">
              {editable ? "Auction status" : "Archived season"}
            </p>
            <h2 className="mt-3 text-3xl font-black sm:text-4xl">
              {snapshot?.lastPurchase
                ? "Final result of this season"
                : editable
                  ? "Auction is ready to begin"
                  : "No results recorded"}
            </h2>

            {snapshot?.lastPurchase ? (
              <div className="mx-auto mt-6 max-w-2xl rounded-2xl border border-yellow-400/30 bg-gradient-to-r from-yellow-500/15 to-orange-500/10 p-6">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-yellow-300">
                  Latest sold
                </p>
                <p className="mt-2 text-2xl font-black sm:text-3xl">
                  {snapshot.lastPurchase.player.playerName}
                </p>
                <p className="mt-1 text-slate-300">
                  to{" "}
                  <span className="font-bold text-white">
                    {snapshot.lastPurchase.team.teamName}
                  </span>{" "}
                  for{" "}
                  <span className="font-black text-yellow-400">
                    {snapshot.lastPurchase.purchasePoints} points
                  </span>
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  Sold at {formatTime(snapshot.lastPurchase.purchasedAt)}
                </p>
              </div>
            ) : (
              <p className="mx-auto mt-3 max-w-xl text-sm text-slate-400">
                {editable
                  ? "The auctioneer will open the first player. Each bid will appear here instantly."
                  : "This season has no recorded results."}
              </p>
            )}

            {!editable && (
              <p className="mx-auto mt-5 max-w-2xl text-xs leading-5 text-slate-500">
                Season 13 was migrated from the previous system. Final team and
                player results are preserved exactly; bid-by-bid history is
                recorded from Season 14 onwards.
              </p>
            )}
          </section>
        )}

        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-black sm:text-2xl">TEAM LEADERBOARD</h2>
            <span className="text-xs text-slate-500">
              Updated {snapshot ? formatTime(snapshot.serverTime) : "—"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(snapshot?.teams ?? []).map((team) => (
              <div
                key={team.id}
                className="rounded-2xl border border-white/10 bg-[#0d1526] p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-black">{team.teamName}</h3>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                    {team.purchasedCount}/5
                  </span>
                </div>

                <p className="mt-1 text-xs text-slate-500">
                  Captain: {team.captain}
                </p>
                <p className="text-xs text-slate-500">
                  Icon: {team.iconPlayer}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-slate-950/50 p-3">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500">
                      Spent
                    </p>
                    <p className="text-2xl font-black text-red-400">
                      {team.spent}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-950/50 p-3">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500">
                      Purse left
                    </p>
                    <p className="text-2xl font-black text-emerald-400">
                      {team.remaining}
                    </p>
                  </div>
                </div>

                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-yellow-400 transition-all duration-700"
                    style={{
                      width: `${Math.min(
                        100,
                        (team.spent / Math.max(1, team.initialPurse)) * 100,
                      )}%`,
                    }}
                  />
                </div>

                <div className="mt-3 space-y-1">
                  {team.players.map((player) => (
                    <div
                      key={player.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate text-slate-300">
                        {player.playerName}
                      </span>
                      <span className="shrink-0 font-bold text-yellow-400">
                        {player.points}
                      </span>
                    </div>
                  ))}
                  {team.players.length === 0 && (
                    <p className="text-xs text-slate-600">No players yet</p>
                  )}
                </div>
              </div>
            ))}

            {(snapshot?.teams.length ?? 0) === 0 && (
              <p className="text-sm text-slate-500">
                This season has no teams yet.
              </p>
            )}
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-xl font-black sm:text-2xl">
            RECENT RESULTS
          </h2>

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d1526]">
            {(snapshot?.recentPurchases ?? []).map((purchase) => (
              <div
                key={purchase.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 px-4 py-3 last:border-b-0"
              >
                <div>
                  <p className="font-bold">
                    {purchase.player.playerName}{" "}
                    <span className="text-xs font-medium text-slate-500">
                      #{purchase.player.playerNumber}
                    </span>
                  </p>
                  <p className="text-xs text-slate-400">
                    {purchase.team.teamName} ·{" "}
                    <span className={categoryColor(purchase.player.category)}>
                      {purchase.player.category}
                    </span>
                  </p>
                </div>
                <p className="text-lg font-black text-yellow-400">
                  {purchase.purchasePoints} pts
                </p>
              </div>
            ))}

            {(snapshot?.recentPurchases.length ?? 0) === 0 && (
              <p className="px-4 py-6 text-slate-500">No results yet.</p>
            )}
          </div>
        </section>

        <footer className="py-4 text-center text-xs tracking-wide text-slate-600">
          WHALES {label.toUpperCase()} · LIVE AUCTION ·{" "}
          {editable ? "EDITABLE SEASON" : "READ-ONLY ARCHIVE"}
        </footer>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0d1526] p-4">
      <p className="text-[11px] uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-3xl font-black text-yellow-400">{value}</p>
    </div>
  );
}
