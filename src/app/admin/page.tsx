"use client";

import { useEffect, useState } from "react";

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
  const [loading, setLoading] = useState(false);

  const [resetting, setResetting] = useState(false);

  async function loadData() {
    const response = await fetch("/api/dashboard", {
      cache: "no-store",
    });

    if (!response.ok) throw new Error("Failed to load dashboard");

    const data = await response.json();

    setPlayers(data.players);
    setTeams(data.teams);
  }

  useEffect(() => {
    loadData().catch(() => setMessage("Unable to load auction data"));
  }, []);

  async function confirmSale() {
    if (!playerId || !teamId || !points) {
      setMessage("Please select all details");
      return;
    }

    if (Number(points) <= 0 || !Number.isInteger(Number(points))) {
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
        setMessage(data.error || data.message || "Sale failed");
      } else {
        setMessage("Player sold successfully!");
        setPlayerId("");
        setTeamId("");
        setPoints("1");
        await loadData();
      }
    } catch {
      setMessage("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function resetAuction() {
    const firstConfirm = window.confirm(
      "WARNING: This will delete ALL auction purchases and restore all 40 players. Continue?",
    );

    if (!firstConfirm) return;

    const secondConfirm = window.confirm(
      "FINAL CONFIRMATION: Are you absolutely sure you want to RESET THE ENTIRE AUCTION?",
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

      setMessage("Auction successfully reset! All 40 players are available.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to reset auction",
      );
    } finally {
      setResetting(false);
    }
  }

  const availablePlayers = players.filter((p) => p.status === "AVAILABLE");

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6">
      <h1 className="text-3xl font-bold text-yellow-400">WHALES SEASON 13</h1>
      <h2 className="text-xl mt-2 mb-8">Admin Auction Control</h2>
      Current Auction Player
      {/* SALE CONTROL */}
      <div className="max-w-xl bg-slate-900 border border-slate-700 rounded-xl p-6 space-y-5">
        <h2 className="text-xl font-bold text-yellow-400">Player Sale</h2>

        <div>
          <label className="block mb-2">Select Player</label>

          <select
            className="w-full p-3 bg-slate-800 rounded"
            value={playerId}
            onChange={(e) => setPlayerId(e.target.value)}
          >
            <option value="">Choose player</option>

            {availablePlayers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.playerNumber ? `#${p.playerNumber} - ` : ""}
                {p.playerName} - {p.category}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block mb-2">Winning Team</label>

          <select
            className="w-full p-3 bg-slate-800 rounded"
            value={teamId}
            onChange={(e) => setTeamId(e.target.value)}
          >
            <option value="">Choose team</option>

            {teams
              .filter((t) => t.purchasedCount < 5 && t.remaining > 0)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.teamName} - Remaining: {t.remaining} points
                </option>
              ))}
          </select>
        </div>

        <div>
          <label className="block mb-2">Sold Points</label>

          <input
            type="number"
            min="1"
            step="1"
            className="w-full p-3 bg-slate-800 rounded"
            value={points}
            onChange={(e) => setPoints(e.target.value)}
          />
        </div>

        <button
          onClick={confirmSale}
          disabled={loading}
          className="w-full bg-yellow-500 text-black font-bold p-3 rounded-lg disabled:opacity-50"
        >
          {loading ? "Processing..." : "CONFIRM SALE"}
        </button>

        {message && <p className="text-yellow-300">{message}</p>}
      </div>
      {/* PLAYER COUNT */}
      <h2 className="text-xl font-bold mt-10 mb-4">
        Available Players: {availablePlayers.length} / 40
      </h2>
      {/* RESET AUCTION */}
      <div className="max-w-xl mt-10 border border-red-700 bg-red-950/30 rounded-xl p-6">
        <h2 className="text-xl font-bold text-red-400">Danger Zone</h2>

        <p className="text-sm text-slate-300 mt-2 mb-5">
          Resetting will delete all auction purchases, restore all 40 players,
          reset team budgets to 30 points and clear the current auction player.
          Your teams and player records will remain.
        </p>

        <button
          onClick={resetAuction}
          disabled={resetting}
          className="w-full bg-red-600 hover:bg-red-700 text-white font-bold p-4 rounded-lg disabled:opacity-50"
        >
          {resetting ? "RESETTING AUCTION..." : "RESET AUCTION"}
        </button>
      </div>
    </main>
  );
}
