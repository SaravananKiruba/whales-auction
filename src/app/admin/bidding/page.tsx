"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { MAX_SQUAD_SIZE } from "@/lib/season";
import type {
  SeasonListResponse,
  SeasonSnapshot,
  SeasonSummary,
} from "@/lib/season-types";

type MessageType = "success" | "error" | "info";

type LastResult = {
  action: "SOLD" | "UNSOLD";
  playerName: string;
  teamName: string | null;
  points: number | null;
};

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function BidControl() {
  const router = useRouter();

  const [activeSeason, setActiveSeason] = useState<number | null>(null);
  const [seasons, setSeasons] = useState<SeasonSummary[]>([]);
  const [snapshot, setSnapshot] = useState<SeasonSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<MessageType>("info");

  const [startPlayerId, setStartPlayerId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [amountState, setAmountState] = useState<{
    key: string;
    value: string;
  }>({ key: "", value: "1" });

  const [autoAdvance, setAutoAdvance] = useState(false);
  const [autoMessage, setAutoMessage] = useState("");
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [newNumber, setNewNumber] = useState("");
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("DIAMOND");
  const [removePlayerId, setRemovePlayerId] = useState("");

  const [lastResult, setLastResult] = useState<LastResult | null>(null);

  const load = useCallback(async () => {
    const listResponse = await fetch("/api/seasons", { cache: "no-store" });

    if (!listResponse.ok) throw new Error("Unable to load seasons");

    const list = (await listResponse.json()) as SeasonListResponse;
    setSeasons(list.seasons);
    setActiveSeason(list.activeSeason);

    const stateResponse = await fetch(
      `/api/seasons/${list.activeSeason}/state`,
      { cache: "no-store" },
    );

    if (!stateResponse.ok) throw new Error("Unable to load Season state");

    const data = (await stateResponse.json()) as SeasonSnapshot;
    setSnapshot(data);
    return data;
  }, []);

  useEffect(() => {
    let active = true;

    async function tick() {
      try {
        await load();
      } catch {
        if (active) {
          setMessageType("error");
          setMessage("Live data is temporarily unavailable. Retrying…");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    tick();
    const timer = setInterval(tick, 2000);

    return () => {
      active = false;
      clearInterval(timer);
      if (autoTimer.current) clearTimeout(autoTimer.current);
    };
  }, [load]);

  useEffect(() => {
    fetch("/api/admin/me", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        if (!data.authenticated) {
          router.replace("/admin/login");
        }
      })
      .catch(() => router.replace("/admin/login"));
  }, [router]);

  const previousSeason = useMemo(
    () =>
      seasons.find(
        (row) => row.season < (activeSeason ?? 0) && row.teams > 0,
      ) ?? null,
    [seasons, activeSeason],
  );

  const eligibleTeams = useMemo(
    () =>
      (snapshot?.teams ?? []).filter(
        (team) =>
          team.purchasedCount < MAX_SQUAD_SIZE && team.remaining > 0,
      ),
    [snapshot],
  );

  const selectedTeamId = eligibleTeams.some(
    (team) => String(team.id) === teamId,
  )
    ? teamId
    : "";

  // Derive the suggested bid from the latest server snapshot. As soon as a
  // new bid arrives, the key changes and the input shows the next valid bid.
  const bidKey = `${snapshot?.currentPlayer?.id ?? "none"}:${
    snapshot?.currentBid?.id ?? "none"
  }`;
  const suggestedAmount = String((snapshot?.currentBid?.amount ?? 0) + 1);
  const amount =
    amountState.key === bidKey ? amountState.value : suggestedAmount;

  function setAmount(value: string) {
    setAmountState({ key: bidKey, value });
  }

  function showMessage(type: MessageType, text: string) {
    setMessageType(type);
    setMessage(text);
  }

  async function post(url: string, body?: unknown) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || "Request failed");
    }

    return data;
  }

  function seasonUrl(path: string) {
    if (!activeSeason) throw new Error("No active season");
    return `/api/seasons/${activeSeason}/${path}`;
  }

  function clearAuto() {
    if (autoTimer.current) {
      clearTimeout(autoTimer.current);
      autoTimer.current = null;
    }
    setAutoMessage("");
  }

  function scheduleAutoAdvance(closedPlayerId: number) {
    if (!autoAdvance) return;

    const next = snapshot?.availablePlayers.find(
      (player) => player.id !== closedPlayerId,
    );

    if (!next) {
      setAutoMessage("No more available players — auto-advance stopped.");
      return;
    }

    clearAuto();
    setAutoMessage(
      `Auto-advancing to #${next.playerNumber} ${next.playerName} in 4s…`,
    );

    autoTimer.current = setTimeout(() => {
      autoTimer.current = null;
      setAutoMessage("");
      void openPlayer(next.id);
    }, 4000);
  }

  async function openPlayer(playerId: number) {
    setBusy(true);
    clearAuto();

    try {
      const data = await post(seasonUrl("open"), { playerId });
      showMessage("success", data.message || "Bidding opened.");
      setStartPlayerId("");
      await load();
    } catch (error) {
      showMessage(
        "error",
        error instanceof Error ? error.message : "Unable to open bidding",
      );
      await load().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  async function placeBid() {
    if (!snapshot?.currentPlayer) return;

    const numericAmount = Number(amount);

    if (!selectedTeamId) {
      showMessage("error", "Select the team placing this bid.");
      return;
    }

    if (!Number.isInteger(numericAmount) || numericAmount <= 0) {
      showMessage("error", "Enter a whole bid amount greater than zero.");
      return;
    }

    setBusy(true);

    try {
      const data = await post(seasonUrl("bid"), {
        playerId: snapshot.currentPlayer.id,
        teamId: Number(selectedTeamId),
        amount: numericAmount,
      });
      showMessage("success", data.message || "Bid placed.");
      setTeamId("");
      await load();
    } catch (error) {
      showMessage(
        "error",
        error instanceof Error ? error.message : "Unable to place bid",
      );
      await load().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  async function undoLastBid() {
    if (!snapshot?.currentPlayer) return;

    setBusy(true);

    try {
      const data = await post(seasonUrl("undo-bid"), {
        playerId: snapshot.currentPlayer.id,
      });
      showMessage("success", data.message || "Last bid removed.");
      await load();
    } catch (error) {
      showMessage(
        "error",
        error instanceof Error ? error.message : "Unable to undo bid",
      );
    } finally {
      setBusy(false);
    }
  }

  async function finalize(action: "SOLD" | "UNSOLD") {
    if (!snapshot?.currentPlayer) return;

    const player = snapshot.currentPlayer;

    const confirmed = window.confirm(
      action === "SOLD"
        ? `Close bidding and mark ${player.playerName} as SOLD?`
        : `Mark ${player.playerName} as UNSOLD? Their bid history stays saved.`,
    );

    if (!confirmed) return;

    setBusy(true);

    try {
      const data = await post(seasonUrl("finalize"), {
        playerId: player.id,
        action,
      });

      setLastResult(data.result as LastResult);
      showMessage("success", data.message || "Bid closed.");
      await load();
      scheduleAutoAdvance(player.id);
    } catch (error) {
      showMessage(
        "error",
        error instanceof Error ? error.message : "Unable to close bid",
      );
      await load().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  async function copyRoster() {
    if (!previousSeason || !activeSeason) return;

    const confirmed = window.confirm(
      `Start Season ${activeSeason} with the ${previousSeason.teams} teams and ${previousSeason.players} players from Season ${previousSeason.season}? No bids or results are copied.`,
    );

    if (!confirmed) return;

    setBusy(true);

    try {
      const data = await post(seasonUrl("copy"), {
        sourceSeason: previousSeason.season,
      });
      showMessage("success", data.message || "Roster copied.");
      await load();
    } catch (error) {
      showMessage(
        "error",
        error instanceof Error ? error.message : "Unable to copy roster",
      );
    } finally {
      setBusy(false);
    }
  }

  async function addPlayer() {
    setBusy(true);

    try {
      const data = await post(seasonUrl("players"), {
        playerNumber: Number(newNumber),
        playerName: newName,
        category: newCategory,
      });
      showMessage("success", data.message || "Player added.");
      setNewNumber("");
      setNewName("");
      setNewCategory("DIAMOND");
      await load();
    } catch (error) {
      showMessage(
        "error",
        error instanceof Error ? error.message : "Unable to add player",
      );
    } finally {
      setBusy(false);
    }
  }

  async function removePlayer() {
    if (!removePlayerId) {
      showMessage("error", "Select a player to remove.");
      return;
    }

    const selected = snapshot?.players.find(
      (player) => String(player.id) === removePlayerId,
    );

    if (
      !window.confirm(
        `Permanently remove ${selected?.playerName ?? "this player"} from Season ${activeSeason}?`,
      )
    ) {
      return;
    }

    setBusy(true);

    try {
      const response = await fetch(
        `/api/seasons/${activeSeason}/players/${removePlayerId}`,
        { method: "DELETE" },
      );
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to remove player");
      }

      showMessage("success", data.message || "Player removed.");
      setRemovePlayerId("");
      await load();
    } catch (error) {
      showMessage(
        "error",
        error instanceof Error ? error.message : "Unable to remove player",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  const inputClass =
    "w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/20";

  const currentPlayer = snapshot?.currentPlayer ?? null;
  const currentBid = snapshot?.currentBid ?? null;
  const reversedBids = snapshot ? [...snapshot.bids].reverse() : [];
  const result = lastResult ?? null;
  const hasTeams = (snapshot?.stats.totalTeams ?? 0) > 0;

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
                WHALES SEASON {activeSeason ?? "…"}
              </h1>
              <p className="mt-1 text-xs font-medium tracking-wide text-slate-400 sm:text-sm">
                Live Bid Control · only the newest season can be edited
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/live?season=${activeSeason ?? ""}`}
              target="_blank"
              className="rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-500"
            >
              LIVE SCREEN
            </a>
            <a
              href={`/history?season=${activeSeason ?? ""}`}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-bold text-slate-200 transition hover:border-yellow-400"
            >
              BID HISTORY
            </a>
            <a
              href="/admin"
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-bold text-slate-200 transition hover:border-yellow-400"
            >
              SEASONS
            </a>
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
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-yellow-400">
            Live Bidding
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Player on the block
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Every bid is saved to the Season {activeSeason ?? ""} database.
            Archived seasons are never modified.
          </p>
        </div>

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

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Available" value={snapshot?.stats.availablePlayers ?? 0} />
          <Stat label="Sold" value={snapshot?.stats.soldPlayers ?? 0} />
          <Stat label="Unsold" value={snapshot?.stats.unsoldPlayers ?? 0} />
          <Stat label="Total Bids" value={snapshot?.stats.totalBids ?? 0} />
        </section>

        {loading && !snapshot ? (
          <div className="rounded-2xl border border-white/10 bg-[#111b2e] p-8 text-center text-slate-400">
            Connecting to the live database…
          </div>
        ) : null}

        {snapshot && !hasTeams ? (
          <section className="rounded-2xl border border-yellow-400/30 bg-yellow-400/5 p-5 sm:p-7">
            <h3 className="text-lg font-bold text-yellow-300">
              Season {snapshot.season} setup
            </h3>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
              Season {snapshot.season} has no teams yet. Copy the roster from a
              previous season to get started — or add players manually below.
              Only teams and players are copied; no results.
            </p>
            {previousSeason ? (
              <button
                onClick={copyRoster}
                disabled={busy}
                className="mt-5 rounded-xl bg-yellow-400 px-5 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-yellow-300 disabled:opacity-50"
              >
                {busy
                  ? "COPYING…"
                  : `COPY SEASON ${previousSeason.season} ROSTER`}
              </button>
            ) : (
              <p className="mt-4 text-xs text-slate-500">
                No previous season with teams is available.
              </p>
            )}
          </section>
        ) : null}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-5">
          <section className="rounded-2xl border border-white/10 bg-[#111b2e] p-5 shadow-xl shadow-black/10 sm:p-7 lg:col-span-3">
            {currentPlayer ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400">
                      ● Bidding live
                    </p>
                    <h3 className="mt-2 text-2xl font-black sm:text-3xl">
                      {currentPlayer.playerName}
                    </h3>
                    <p className="mt-1 text-sm text-slate-400">
                      #{currentPlayer.playerNumber} ·{" "}
                      <span className={categoryClass(currentPlayer.category)}>
                        {currentPlayer.category}
                      </span>
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-950/60 px-5 py-4 text-right">
                    <p className="text-xs uppercase tracking-wide text-slate-400">
                      Current highest
                    </p>
                    <p className="mt-1 text-4xl font-black text-yellow-400">
                      {currentBid?.amount ?? 0}
                    </p>
                    <p className="text-xs text-slate-400">
                      {currentBid ? currentBid.teamName : "No bids yet"}
                    </p>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-1">
                    <label className="mb-2 block text-xs font-semibold text-slate-300">
                      Bidding team
                    </label>
                    <select
                      className={inputClass}
                      value={selectedTeamId}
                      onChange={(event) => setTeamId(event.target.value)}
                    >
                      <option value="">Choose team</option>
                      {eligibleTeams.map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.teamName} · {team.remaining} left ·{" "}
                          {team.purchasedCount}/{MAX_SQUAD_SIZE}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-300">
                      Bid points
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      className={inputClass}
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      onClick={placeBid}
                      disabled={busy}
                      className="w-full rounded-xl bg-emerald-500 px-5 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                    >
                      {busy ? "SAVING…" : "PLACE BID"}
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={undoLastBid}
                    disabled={busy || reversedBids.length === 0}
                    className="rounded-xl border border-slate-600 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:border-yellow-400 disabled:opacity-40"
                  >
                    UNDO LAST BID
                  </button>
                  <button
                    onClick={() => finalize("UNSOLD")}
                    disabled={busy}
                    className="rounded-xl border border-orange-500/40 bg-orange-500/10 px-4 py-2.5 text-xs font-bold text-orange-300 transition hover:bg-orange-500 hover:text-white disabled:opacity-40"
                  >
                    MARK UNSOLD
                  </button>
                  <button
                    onClick={() => finalize("SOLD")}
                    disabled={busy || !currentBid}
                    className="ml-auto rounded-xl bg-yellow-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-yellow-300 disabled:opacity-40"
                  >
                    SOLD TO HIGHEST BIDDER
                  </button>
                </div>

                <div className="mt-7">
                  <div className="mb-3 flex items-center justify-between">
                    <h4 className="text-sm font-bold uppercase tracking-wide text-slate-300">
                      Bid history · {snapshot?.bids.length ?? 0} bids
                    </h4>
                    <span className="text-xs text-slate-500">Newest first</span>
                  </div>

                  <div className="max-h-80 overflow-y-auto rounded-xl border border-white/10">
                    {reversedBids.map((bid) => (
                      <div
                        key={bid.id}
                        className="flex items-center justify-between gap-3 border-b border-white/5 px-4 py-3 last:border-b-0"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-slate-300">
                            {bid.sequence}
                          </span>
                          <div>
                            <p className="text-sm font-bold">
                              {bid.team.teamName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {formatTime(bid.createdAt)}
                            </p>
                          </div>
                        </div>
                        <p className="text-lg font-black text-yellow-400">
                          {bid.amount} pts
                        </p>
                      </div>
                    ))}

                    {reversedBids.length === 0 && (
                      <p className="px-4 py-6 text-center text-sm text-slate-500">
                        No bids yet. Select a team and place the opening bid.
                      </p>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div>
                <h3 className="text-xl font-bold">Start the next player</h3>
                <p className="mt-2 text-sm text-slate-400">
                  The next player only opens after you close the current bid.
                  Select an available player and start bidding.
                </p>

                {result && (
                  <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-emerald-300">
                      Last result
                    </p>
                    <p className="mt-1 text-lg font-black">
                      {result.action === "SOLD"
                        ? `${result.playerName} sold to ${result.teamName} for ${result.points} pts`
                        : `${result.playerName} marked unsold`}
                    </p>
                  </div>
                )}

                {autoMessage && (
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-yellow-400/30 bg-yellow-400/10 p-4">
                    <p className="text-sm font-semibold text-yellow-200">
                      {autoMessage}
                    </p>
                    <button
                      onClick={clearAuto}
                      className="rounded-lg border border-yellow-400/40 px-3 py-1.5 text-xs font-bold text-yellow-200"
                    >
                      CANCEL
                    </button>
                  </div>
                )}

                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <select
                    className={inputClass}
                    value={startPlayerId}
                    onChange={(event) => setStartPlayerId(event.target.value)}
                  >
                    <option value="">Choose an available player</option>
                    {(snapshot?.availablePlayers ?? []).map((player) => (
                      <option key={player.id} value={player.id}>
                        #{player.playerNumber} · {player.playerName} ·{" "}
                        {player.category}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() => openPlayer(Number(startPlayerId))}
                    disabled={busy || !startPlayerId}
                    className="shrink-0 rounded-xl bg-yellow-400 px-6 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-yellow-300 disabled:opacity-40"
                  >
                    {busy ? "OPENING…" : "START BIDDING"}
                  </button>
                </div>

                <label className="mt-4 flex w-fit cursor-pointer items-center gap-2 text-xs text-slate-400">
                  <input
                    type="checkbox"
                    checked={autoAdvance}
                    onChange={(event) => {
                      setAutoAdvance(event.target.checked);
                      if (!event.target.checked) clearAuto();
                    }}
                    className="h-4 w-4 accent-yellow-400"
                  />
                  Auto-open next player 4s after a bid closes
                </label>

                {lastResult || snapshot?.lastPurchase ? (
                  <div className="mt-6 rounded-xl bg-slate-950/50 p-4 text-sm text-slate-400">
                    Latest sale:{" "}
                    <span className="font-semibold text-slate-200">
                      {snapshot?.lastPurchase
                        ? `${snapshot.lastPurchase.player.playerName} → ${snapshot.lastPurchase.team.teamName} (${snapshot.lastPurchase.purchasePoints} pts)`
                        : "—"}
                    </span>
                  </div>
                ) : null}
              </div>
            )}
          </section>

          <section className="space-y-6 lg:col-span-2">
            <div className="rounded-2xl border border-white/10 bg-[#111b2e] p-5 sm:p-6">
              <h3 className="text-lg font-bold">Team purses</h3>
              <p className="mt-1 text-xs text-slate-400">
                Live remaining points and squad slots
              </p>

              <div className="mt-4 space-y-3">
                {(snapshot?.teams ?? []).map((team) => (
                  <div
                    key={team.id}
                    className="rounded-xl border border-white/10 bg-slate-950/40 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold">{team.teamName}</p>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                        {team.purchasedCount}/{MAX_SQUAD_SIZE}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="text-red-300">Spent {team.spent}</span>
                      <span className="font-bold text-emerald-300">
                        Left {team.remaining}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-yellow-400"
                        style={{
                          width: `${Math.min(
                            100,
                            (team.spent / Math.max(1, team.initialPurse)) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}

                {(snapshot?.teams.length ?? 0) === 0 && (
                  <p className="text-sm text-slate-500">No teams yet.</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111b2e] p-5 sm:p-6">
              <h3 className="text-lg font-bold">Add player</h3>
              <p className="mt-1 text-xs text-slate-400">
                New players are available for bidding immediately
              </p>

              <div className="mt-4 space-y-3">
                <input
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Serial number"
                  className={inputClass}
                  value={newNumber}
                  onChange={(event) => setNewNumber(event.target.value)}
                />
                <input
                  type="text"
                  placeholder="Player name"
                  className={inputClass}
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                />
                <select
                  className={inputClass}
                  value={newCategory}
                  onChange={(event) => setNewCategory(event.target.value)}
                >
                  <option value="DIAMOND">Diamond</option>
                  <option value="GOLD">Gold</option>
                  <option value="SILVER">Silver</option>
                  <option value="COPPER">Copper</option>
                </select>
                <button
                  onClick={addPlayer}
                  disabled={busy}
                  className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  {busy ? "ADDING…" : "ADD PLAYER"}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-red-500/20 bg-[#111b2e] p-5 sm:p-6">
              <h3 className="text-base font-bold text-red-300">
                Remove player
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Only players with no bids and no purchase can be removed.
              </p>

              <div className="mt-3 space-y-3">
                <select
                  className={inputClass}
                  value={removePlayerId}
                  onChange={(event) => setRemovePlayerId(event.target.value)}
                >
                  <option value="">Choose a player</option>
                  {(snapshot?.players ?? [])
                    .filter((player) => player.status !== "SOLD")
                    .map((player) => (
                      <option key={player.id} value={player.id}>
                        #{player.playerNumber} · {player.playerName} ·{" "}
                        {player.category} ({player.status})
                      </option>
                    ))}
                </select>
                <button
                  onClick={removePlayer}
                  disabled={busy || !removePlayerId}
                  className="w-full rounded-xl border border-red-500/30 bg-red-500/10 py-3 text-sm font-bold text-red-300 transition hover:bg-red-600 hover:text-white disabled:opacity-40"
                >
                  {busy ? "REMOVING…" : "REMOVE PLAYER"}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111b2e] p-5 text-xs text-slate-400 sm:p-6">
              Need to clear test bids? Open the{" "}
              <a
                href="/admin"
                className="font-bold text-yellow-400 underline decoration-yellow-400/40"
              >
                Season Manager
              </a>{" "}
              and reset Season {activeSeason ?? ""}. Older seasons stay locked.
            </div>
          </section>
        </div>

        <footer className="border-t border-white/10 py-5 text-center">
          <p className="text-xs tracking-wide text-slate-500">
            WHALES SEASON {activeSeason ?? ""} · LIVE BID CONTROL · ARCHIVED
            SEASONS READ-ONLY
          </p>
        </footer>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#111b2e] p-4">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-black text-yellow-400">{value}</p>
    </div>
  );
}

function categoryClass(category: string) {
  switch (category) {
    case "DIAMOND":
      return "text-blue-400";
    case "GOLD":
      return "text-yellow-400";
    case "SILVER":
      return "text-slate-300";
    case "COPPER":
      return "text-orange-400";
    default:
      return "text-slate-300";
  }
}
