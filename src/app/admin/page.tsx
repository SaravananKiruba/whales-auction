
"use client";

import { useEffect, useState } from "react";

type Player = {
  id: number;
  playerName: string;
  category: string;
  status: string;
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
  const [selectedCurrentPlayerId, setSelectedCurrentPlayerId] = useState("");
  const [currentPlayerMessage, setCurrentPlayerMessage] = useState("");
  const [settingCurrentPlayer, setSettingCurrentPlayer] = useState(false);
  async function loadData() {
    const response = await fetch("/api/dashboard", {
      cache: "no-store",
    });

    const data = await response.json();

    setPlayers(data.players);
    setTeams(data.teams);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function setCurrentAuctionPlayer() {
  if (!selectedCurrentPlayerId) {
    alert("Please select a player");
    return;
  }

  setSettingCurrentPlayer(true);
  setCurrentPlayerMessage("");

  try {
    const response = await fetch("/api/auction/current", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        playerId: Number(selectedCurrentPlayerId),
        auctionStatus: "LIVE",
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Failed to set player");
    }

    setCurrentPlayerMessage("Current auction player updated successfully!");
  } catch (error) {
    setCurrentPlayerMessage(
      error instanceof Error ? error.message : "Something went wrong"
    );
  } finally {
    setSettingCurrentPlayer(false);
  }
}

  async function confirmSale() {
    if (!playerId || !teamId || !points) {
      setMessage("Please select all details");
      return;
    }

    if (!window.confirm("Confirm this player sale?")) return;

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/auction/sell", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          playerId: Number(playerId),
          teamId: Number(teamId),
          points: Number(points),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.error);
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

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6">
      <h1 className="text-3xl font-bold text-yellow-400">
        WHALES SEASON 13
      </h1>

      <h2 className="text-xl mt-2 mb-8">
        Admin Auction Control
      </h2>

      <div className="max-w-xl bg-slate-900 border border-slate-700 rounded-xl p-6 space-y-5">

        <div>
          <label className="block mb-2">Select Player</label>
          <select
            className="w-full p-3 bg-slate-800 rounded"
            value={playerId}
            onChange={(e) => setPlayerId(e.target.value)}
          >
            <option value="">Choose player</option>
            {players.filter(p => p.status === "AVAILABLE").map(p => (
              <option key={p.id} value={p.id}>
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
            {teams.filter(t => t.purchasedCount < 5 && t.remaining > 0).map(t => (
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

        {message && (
          <p className="text-yellow-300">{message}</p>
        )}
      </div>

      <h2 className="text-xl font-bold mt-10 mb-4">
        Available Players: {players.filter(p => p.status === "AVAILABLE").length}
      </h2>

      
    </main>
  );
}
