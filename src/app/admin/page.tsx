
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Player = {
  id: number;
  playerName: string;
  category: string;
  status: string;
  playerNumber?: number;
};

type Team = {
  id: number;
  teamName: string;
  remaining: number;
  purchasedCount: number;
};

export default function AdminAuction() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [playerId, setPlayerId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [points, setPoints] = useState("1");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Add Player form
  const [newPlayerNumber, setNewPlayerNumber] = useState("");
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerCategory, setNewPlayerCategory] = useState("DIAMOND");
  const [addingPlayer, setAddingPlayer] = useState(false);
  const [removePlayerId, setRemovePlayerId] = useState("");
  const [deletingPlayer, setDeletingPlayer] = useState(false);
  const [playerFormMessage, setPlayerFormMessage] = useState("");
  const [playerFormMessageType, setPlayerFormMessageType] =
    useState<"success" | "error">("success");

  const router = useRouter();

  useEffect(() => {
    async function checkAdmin() {
      try {
        const response = await fetch("/api/admin/me", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!data.authenticated) {
          router.replace("/admin/login");
        }
      } catch {
        router.replace("/admin/login");
      }
    }

    checkAdmin();
  }, [router]);

  async function handleLogout() {
    await fetch("/api/admin/logout", {
      method: "POST",
    });

    router.replace("/admin/login");
    router.refresh();
  }

  async function loadData() {
    const response = await fetch("/api/dashboard", {
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error("Failed to load dashboard");
    }

    const data = await response.json();

    setPlayers(data.players);
    setTeams(data.teams);
  }

  useEffect(() => {
    loadData().catch(() => {
      setMessageType("error");
      setMessage("Unable to load auction data");
    });
  }, []);

  async function addPlayer() {
    const serialNumber = Number(newPlayerNumber);

    if (!newPlayerNumber || !Number.isInteger(serialNumber) || serialNumber <= 0) {
      setPlayerFormMessageType("error");
      setPlayerFormMessage("Enter a valid positive serial number");
      return;
    }

    if (!newPlayerName.trim()) {
      setPlayerFormMessageType("error");
      setPlayerFormMessage("Enter the player name");
      return;
    }

    setAddingPlayer(true);
    setPlayerFormMessage("");

    try {
      const response = await fetch("/api/players", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerNumber: serialNumber,
          playerName: newPlayerName.trim(),
          category: newPlayerCategory,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setPlayerFormMessageType("error");
        setPlayerFormMessage(data.message || "Unable to add player");
        return;
      }

      setPlayerFormMessageType("success");
      setPlayerFormMessage("Player added successfully!");
      setNewPlayerNumber("");
      setNewPlayerName("");
      setNewPlayerCategory("DIAMOND");

      await loadData();
    } catch {
      setPlayerFormMessageType("error");
      setPlayerFormMessage("Something went wrong while adding the player");
    } finally {
      setAddingPlayer(false);
    }
  }

  async function removePlayer() {
    if (!removePlayerId) {
      setPlayerFormMessageType("error");
      setPlayerFormMessage("Select a player to remove");
      return;
    }

    const selectedPlayer = players.find((p) => p.id === Number(removePlayerId));
    if (!selectedPlayer) {
      setPlayerFormMessageType("error");
      setPlayerFormMessage("Selected player was not found");
      return;
    }

    if (
      !window.confirm(
        `Permanently delete ${selectedPlayer.playerName} from the database? This cannot be undone.`
      )
    ) return;

    setDeletingPlayer(true);
    setPlayerFormMessage("");

    try {
      const response = await fetch(`/api/players/${removePlayerId}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) {
        setPlayerFormMessageType("error");
        setPlayerFormMessage(data.message || "Unable to remove player");
        return;
      }

      setPlayerFormMessageType("success");
      setPlayerFormMessage("Player permanently removed from the database.");
      setRemovePlayerId("");
      await loadData();
    } catch {
      setPlayerFormMessageType("error");
      setPlayerFormMessage("Something went wrong while removing the player");
    } finally {
      setDeletingPlayer(false);
    }
  }

  async function confirmSale() {
    if (!playerId || !teamId || !points) {
      setMessageType("error");
      setMessage("Please select all details");
      return;
    }

    if (Number(points) <= 0 || !Number.isInteger(Number(points))) {
      setMessageType("error");
      setMessage("Enter valid whole points greater than zero");
      return;
    }

    if (!window.confirm("Confirm this player sale?")) return;

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/auction/sell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerId: Number(playerId),
          teamId: Number(teamId),
          points: Number(points),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessageType("error");
        setMessage(data.error || data.message || "Sale failed");
      } else {
        setMessageType("success");
        setMessage("Player sold successfully!");

        setPlayerId("");
        setTeamId("");
        setPoints("1");

        await loadData();
      }
    } catch {
      setMessageType("error");
      setMessage("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function resetAuction() {
    const firstConfirm = window.confirm(
      "WARNING: This will delete ALL auction purchases and restore all 40 players. Continue?"
    );

    if (!firstConfirm) return;

    const secondConfirm = window.confirm(
      "FINAL CONFIRMATION: Are you absolutely sure you want to RESET THE ENTIRE AUCTION?"
    );

    if (!secondConfirm) return;

    setResetting(true);
    setMessage("");

    try {
      const response = await fetch("/api/auction/reset", {
        method: "POST",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Auction reset failed");
      }

      setPlayerId("");
      setTeamId("");
      setPoints("1");

      await loadData();

      setMessageType("success");
      setMessage("Auction successfully reset! All 40 players are available.");
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error ? error.message : "Unable to reset auction"
      );
    } finally {
      setResetting(false);
    }
  }

  const availablePlayers = players.filter(
    (p) => p.status === "AVAILABLE"
  );

  const soldPlayers = players.length - availablePlayers.length;

  const eligibleTeams = teams.filter(
    (t) => t.purchasedCount < 5 && t.remaining > 0
  );

  const inputClass =
    "w-full rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/20";

  return (
    <main className="min-h-screen bg-[#080d19] text-white">

      {/* HEADER */}
      <header className="border-b border-white/10 bg-[#0d1424]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">

          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-yellow-400 text-xl font-black text-slate-950 shadow-lg shadow-yellow-400/10">
              W
            </div>

            <div>
              <h1 className="text-xl font-black tracking-wide text-yellow-400 sm:text-2xl">
                WHALES SEASON 13
              </h1>
              <p className="mt-1 text-xs font-medium tracking-wide text-slate-400 sm:text-sm">
                Admin Auction Control
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-3 text-sm font-bold text-red-400 transition hover:border-red-500 hover:bg-red-500 hover:text-white active:scale-[0.98] sm:w-auto"
          >
            <span>↪</span>
            LOGOUT
          </button>

        </div>
      </header>

      {/* MAIN CONTENT */}
      <div className="mx-auto max-w-7xl space-y-7 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">

        {/* PAGE TITLE */}
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-yellow-400">
            Management Dashboard
          </p>

          <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Auction Overview
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Manage player sales, monitor teams and control your auction.
          </p>
        </div>

        {/* STATISTICS */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

          <div className="rounded-2xl border border-white/10 bg-[#111b2e] p-5 shadow-lg shadow-black/10">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">
                Available Players
              </p>
              <span className="rounded-xl bg-emerald-400/10 px-3 py-2 text-lg">
                ⚽
              </span>
            </div>

            <p className="mt-4 text-3xl font-bold text-emerald-400">
              {availablePlayers.length}
              <span className="ml-2 text-sm font-medium text-slate-500">
                / {players.length}
              </span>
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Players ready for auction
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#111b2e] p-5 shadow-lg shadow-black/10">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">
                Players Sold
              </p>
              <span className="rounded-xl bg-yellow-400/10 px-3 py-2 text-lg">
                🏆
              </span>
            </div>

            <p className="mt-4 text-3xl font-bold text-yellow-400">
              {soldPlayers}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Successfully purchased players
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#111b2e] p-5 shadow-lg shadow-black/10">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-400">
                Total Teams
              </p>
              <span className="rounded-xl bg-blue-400/10 px-3 py-2 text-lg">
                👥
              </span>
            </div>

            <p className="mt-4 text-3xl font-bold text-blue-400">
              {teams.length}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Registered auction teams
            </p>
          </div>

        </div>

        {/* ADD PLAYER */}
        <section className="rounded-2xl border border-white/10 bg-[#111b2e] p-5 shadow-xl shadow-black/10 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/10 text-xl">
              +
            </div>
            <div>
              <h3 className="text-lg font-bold text-white sm:text-xl">
                Add New Player
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Register a player with a unique serial number
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-300">
                Serial Number
              </label>
              <input
                type="number"
                min="1"
                step="1"
                placeholder="Enter serial number"
                className={inputClass}
                value={newPlayerNumber}
                onChange={(e) => setNewPlayerNumber(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-300">
                Player Name
              </label>
              <input
                type="text"
                placeholder="Enter player name"
                className={inputClass}
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-300">
                Category
              </label>
              <select
                className={inputClass}
                value={newPlayerCategory}
                onChange={(e) => setNewPlayerCategory(e.target.value)}
              >
                <option value="DIAMOND">Diamond</option>
                <option value="GOLD">Gold</option>
                <option value="SILVER">Silver</option>
                <option value="COPPER">Copper</option>
              </select>
            </div>
          </div>

          {playerFormMessage && (
            <div
              className={`mt-4 rounded-xl border p-4 text-sm font-medium ${
                playerFormMessageType === "success"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-red-500/30 bg-red-500/10 text-red-400"
              }`}
            >
              {playerFormMessage}
            </div>
          )}

          <button
            onClick={addPlayer}
            disabled={addingPlayer}
            className="mt-5 flex w-full items-center justify-center rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-extrabold tracking-wide text-slate-950 transition hover:bg-emerald-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 md:w-auto md:min-w-52"
          >
            {addingPlayer ? "ADDING PLAYER..." : "ADD PLAYER"}
          </button>
        </section>

        {/* REMOVE PLAYER */}
        <section className="rounded-2xl border border-red-500/20 bg-[#111b2e] p-5 shadow-xl shadow-black/10 sm:p-7">
          <div className="mb-5">
            <h3 className="text-lg font-bold text-red-400 sm:text-xl">
              Remove Player
            </h3>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Permanently delete an unsold player from the database. Players with auction purchase records cannot be deleted.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              className={inputClass}
              value={removePlayerId}
              onChange={(e) => setRemovePlayerId(e.target.value)}
            >
              <option value="">Choose an unsold player</option>
              {players.filter((p) => p.status !== "SOLD").map((p) => (
                <option key={p.id} value={p.id}>
                  {p.playerNumber ? `#${p.playerNumber} - ` : ""}
                  {p.playerName} - {p.category} ({p.status})
                </option>
              ))}
            </select>

            <button
              onClick={removePlayer}
              disabled={deletingPlayer || !removePlayerId}
              className="shrink-0 rounded-xl border border-red-500/30 bg-red-500/10 px-6 py-3.5 text-sm font-bold text-red-400 transition hover:bg-red-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deletingPlayer ? "REMOVING..." : "REMOVE PLAYER"}
            </button>
          </div>
        </section>

        {/* AUCTION CONTENT */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-5">

          {/* PLAYER SALE */}
          <section className="rounded-2xl border border-white/10 bg-[#111b2e] p-5 shadow-xl shadow-black/10 sm:p-7 lg:col-span-3">

            <div className="mb-7 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-yellow-400/10 text-xl">
                🏏
              </div>

              <div>
                <h3 className="text-lg font-bold text-white sm:text-xl">
                  Player Sale
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Assign a player to the winning team
                </p>
              </div>
            </div>

            <div className="space-y-5">

              {/* SELECT PLAYER */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  Select Player
                </label>

                <select
                  className={inputClass}
                  value={playerId}
                  onChange={(e) => setPlayerId(e.target.value)}
                >
                  <option value="">Choose an available player</option>

                  {availablePlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.playerNumber ? `#${p.playerNumber} - ` : ""}
                      {p.playerName} - {p.category}
                    </option>
                  ))}
                </select>

                <p className="mt-2 text-xs text-slate-500">
                  {availablePlayers.length} players currently available
                </p>
              </div>

              {/* SELECT TEAM */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  Winning Team
                </label>

                <select
                  className={inputClass}
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                >
                  <option value="">Choose winning team</option>

                  {eligibleTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.teamName} - Remaining: {t.remaining} points
                    </option>
                  ))}
                </select>

                <p className="mt-2 text-xs text-slate-500">
                  {eligibleTeams.length} teams eligible for purchase
                </p>
              </div>

              {/* SOLD POINTS */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-300">
                  Sold Points
                </label>

                <input
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Enter winning points"
                  className={inputClass}
                  value={points}
                  onChange={(e) => setPoints(e.target.value)}
                />
              </div>

              {/* MESSAGE */}
              {message && (
                <div
                  className={`rounded-xl border p-4 text-sm font-medium ${
                    messageType === "success"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                      : "border-red-500/30 bg-red-500/10 text-red-400"
                  }`}
                >
                  {message}
                </div>
              )}

              {/* CONFIRM BUTTON */}
              <button
                onClick={confirmSale}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-yellow-400 px-5 py-4 text-sm font-extrabold tracking-wide text-slate-950 shadow-lg shadow-yellow-400/10 transition hover:bg-yellow-300 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "PROCESSING SALE..." : "CONFIRM PLAYER SALE"}
              </button>

            </div>
          </section>

          {/* AUCTION STATUS */}
          <section className="space-y-6 lg:col-span-2">

            <div className="rounded-2xl border border-white/10 bg-[#111b2e] p-5 shadow-xl shadow-black/10 sm:p-6">

              <h3 className="text-lg font-bold">
                Auction Progress
              </h3>

              <p className="mt-1 text-sm text-slate-400">
                Current player sale statistics
              </p>

              <div className="mt-6">
                <div className="mb-3 flex items-center justify-between text-sm">
                  <span className="text-slate-400">
                    Players Sold
                  </span>
                  <span className="font-bold text-yellow-400">
                    {players.length > 0
                      ? Math.round((soldPlayers / players.length) * 100)
                      : 0}%
                  </span>
                </div>

                <div className="h-3 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-yellow-400 transition-all duration-500"
                    style={{
                      width: `${
                        players.length > 0
                          ? (soldPlayers / players.length) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>

                <div className="mt-3 flex justify-between text-xs text-slate-500">
                  <span>{soldPlayers} Sold</span>
                  <span>{availablePlayers.length} Available</span>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-800/70 p-4">
                  <p className="text-xs text-slate-400">Total Players</p>
                  <p className="mt-2 text-2xl font-bold">
                    {players.length}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-800/70 p-4">
                  <p className="text-xs text-slate-400">Teams</p>
                  <p className="mt-2 text-2xl font-bold">
                    {teams.length}
                  </p>
                </div>
              </div>

            </div>

            {/* DANGER ZONE */}
            <div className="rounded-2xl border border-red-500/30 bg-red-500/[0.04] p-5 sm:p-6">

              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/10 text-xl">
                  ⚠️
                </span>

                <div>
                  <h3 className="font-bold text-red-400">
                    Danger Zone
                  </h3>
                  <p className="text-xs text-slate-500">
                    Irreversible action
                  </p>
                </div>
              </div>

              <p className="my-5 text-sm leading-6 text-slate-400">
                Resetting will delete all auction purchases, restore all 40
                players, reset team budgets to 30 points and clear the current
                auction player. Your teams and player records will remain.
              </p>

              <button
                onClick={resetAuction}
                disabled={resetting}
                className="w-full rounded-xl border border-red-500/30 bg-red-600 px-4 py-3.5 text-sm font-bold text-white transition hover:bg-red-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {resetting ? "RESETTING AUCTION..." : "RESET ENTIRE AUCTION"}
              </button>

            </div>

          </section>

        </div>

        {/* FOOTER */}
        <footer className="border-t border-white/10 py-5 text-center">
          <p className="text-xs tracking-wide text-slate-500">
            WHALES SEASON 13 · AUCTION MANAGEMENT
          </p>
        </footer>

      </div>
    </main>
  );
}
