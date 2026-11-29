"use client";

import { useEffect, useState } from "react";

type Team = {
  id: number;
  teamName: string;
  captain: string;
  iconPlayer: string;
  spent: number;
  remaining: number;
  purchasedCount: number;
};

export default function Home() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [stats, setStats] = useState({
    totalPlayers: 0,
    soldPlayers: 0,
    availablePlayers: 0,
  });

  async function loadDashboard() {
    const response = await fetch("/api/dashboard", {
      cache: "no-store",
    });

    if (!response.ok) return;

    const data = await response.json();
    setTeams(data.teams);
    setStats(data);
  }

  useEffect(() => {
    loadDashboard();

    const timer = setInterval(loadDashboard, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6">
      <h1 className="text-3xl font-bold text-yellow-400">WHALES SEASON 13</h1>

      <p className="text-slate-400 mt-2">Live Player Auction Dashboard</p>
      <div className="flex gap-3 my-5">
        <a
          href="/admin"
          className="bg-yellow-500 text-black p-3 rounded-lg font-bold"
        >
          Auction Control
        </a>

        <a href="/history" className="bg-slate-700 p-3 rounded-lg">
          Auction History
        </a>
        <a href="/teams" className="bg-blue-600 p-3 rounded-lg font-bold">
          Team Squads
        </a>
        <a
          href="/live"
          target="_blank"
          className="bg-red-600 text-white p-3 rounded-lg font-bold"
        >
          LIVE AUCTION SCREEN
        </a>
      </div>
      <div className="grid grid-cols-3 gap-4 my-8">
        <Stat title="Teams" value={teams.length} />
        <Stat title="Players Sold" value={stats.soldPlayers} />
        <Stat title="Available" value={stats.availablePlayers} />
      </div>

      <h2 className="text-xl font-bold mb-4">Team Auction Status</h2>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {teams.map((team) => (
          <div
            key={team.id}
            className="bg-slate-900 border border-slate-700 rounded-xl p-5"
          >
            <h3 className="font-bold text-yellow-400 text-lg">
              {team.teamName}
            </h3>

            <p className="text-sm text-slate-400 mt-2">
              Captain: {team.captain}
            </p>

            <p className="text-sm text-slate-400">Icon: {team.iconPlayer}</p>

            <div className="border-t border-slate-700 my-4" />

            <p>Purchased: {team.purchasedCount}/5</p>

            <p className="mt-2 text-red-400">Spent: {team.spent} points</p>

            <p className="mt-2 text-green-400 font-bold">
              Remaining: {team.remaining} points
            </p>
          </div>
        ))}
      </div>
    </main>
  );
}

function Stat({ title, value }: { title: string; value: number }) {
  return (
    <div className="bg-slate-900 rounded-xl p-4">
      <p className="text-slate-400 text-sm">{title}</p>
      <p className="text-3xl font-bold mt-2">{value}</p>
    </div>
  );
}
