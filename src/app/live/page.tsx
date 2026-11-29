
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

type Purchase = {
  id: number;
  purchasePoints: number;
  team: { teamName: string };
  player: {
    playerName: string;
    category: string;
  };
};

const categoryColors: Record<string, string> = {
  DIAMOND: "text-blue-400",
  GOLD: "text-yellow-400",
  SILVER: "text-gray-300",
  COPPER: "text-orange-400",
};

export default function LiveAuction() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [history, setHistory] = useState<Purchase[]>([]);
  const [stats, setStats] = useState({
    totalPlayers: 40,
    soldPlayers: 0,
    availablePlayers: 40,
  });

  async function loadData() {
    try {
      const [dashboardRes, historyRes] = await Promise.all([
        fetch("/api/dashboard", { cache: "no-store" }),
        fetch("/api/auction/history", { cache: "no-store" }),
      ]);

      if (!dashboardRes.ok || !historyRes.ok) return;

      const dashboard = await dashboardRes.json();
      const purchases = await historyRes.json();

      setTeams(dashboard.teams);
      setStats(dashboard);
      setHistory(purchases);
    } catch (error) {
      console.error("Live dashboard refresh failed", error);
    }
  }

  useEffect(() => {
    loadData();

    const timer = setInterval(loadData, 3000);
    return () => clearInterval(timer);
  }, []);

  const latest = history[0];

  const completedTeams = teams.filter(
    (team) => team.purchasedCount === 5
  ).length;

  return (
    <main className="min-h-screen bg-[#080D19] text-white p-5 md:p-8">

      {/* HEADER */}
      <header className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-700 pb-5">
        <div>
          <h1 className="text-3xl md:text-5xl font-black text-yellow-400">
            WHALES SEASON 13
          </h1>
          <p className="text-slate-400 mt-2">
            LIVE PLAYER AUCTION
          </p>
        </div>

        <div className="bg-red-600 px-5 py-2 rounded-full font-bold">
          ● LIVE AUCTION
        </div>
      </header>

      {/* STATISTICS */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3 my-7">
        <Stat title="TOTAL TEAMS" value={teams.length} />
        <Stat title="TOTAL PLAYERS" value={stats.totalPlayers} />
        <Stat title="PLAYERS SOLD" value={stats.soldPlayers} />
        <Stat title="REMAINING" value={stats.availablePlayers} />
      </section>

      {/* LATEST SALE */}
      <section className="bg-gradient-to-r from-yellow-600 to-orange-600 rounded-2xl p-6 mb-8">
        <p className="font-bold text-black/70 text-sm">
          LATEST SOLD PLAYER
        </p>

        {latest ? (
          <div className="flex flex-wrap justify-between items-center gap-4 mt-3">
            <div>
              <h2 className="text-3xl md:text-4xl font-black text-black">
                {latest.player.playerName}
              </h2>
              <p className="text-black/80 font-semibold mt-2">
                {latest.player.category} CATEGORY
              </p>
              <p className="text-black/80">
                SOLD TO {latest.team.teamName}
              </p>
            </div>

            <div>
              <p className="text-black/70 text-sm">SOLD POINTS</p>
              <p className="text-5xl font-black text-black">
                {latest.purchasePoints}
              </p>
            </div>
          </div>
        ) : (
          <h2 className="text-2xl font-bold text-black mt-3">
            Auction is ready to begin!
          </h2>
        )}
      </section>

      {/* TEAM CARDS */}
      <div className="flex justify-between items-center mb-5">
        <h2 className="text-2xl font-bold">TEAM LEADERBOARD</h2>
        <span className="text-green-400 text-sm">
          {completedTeams}/8 Teams Completed
        </span>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {teams.map((team, index) => {
          const percentage = (team.purchasedCount / 5) * 100;

          return (
            <div
              key={team.id}
              className="bg-[#131D30] border border-slate-700 rounded-xl p-5"
            >
              <div className="flex justify-between items-center">
                <span className="text-yellow-400 font-bold">
                  TEAM {index + 1}
                </span>

                <span className="text-xs bg-slate-700 px-2 py-1 rounded">
                  {team.purchasedCount}/5
                </span>
              </div>

              <h3 className="text-xl font-black mt-3">
                {team.teamName}
              </h3>

              <p className="text-sm text-slate-400 mt-2">
                Captain: {team.captain}
              </p>

              <p className="text-sm text-slate-400">
                Icon: {team.iconPlayer}
              </p>

              <div className="grid grid-cols-2 gap-3 mt-5">
                <div className="bg-slate-800 p-3 rounded-lg">
                  <p className="text-xs text-slate-400">SPENT</p>
                  <p className="text-2xl font-bold text-red-400">
                    {team.spent}
                  </p>
                </div>

                <div className="bg-slate-800 p-3 rounded-lg">
                  <p className="text-xs text-slate-400">PURSE LEFT</p>
                  <p className="text-2xl font-bold text-green-400">
                    {team.remaining}
                  </p>
                </div>
              </div>

              <div className="mt-4 bg-slate-700 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-yellow-400 h-full"
                  style={{ width: `${percentage}%` }}
                />
              </div>

              <p className="text-xs text-slate-400 mt-2">
                {5 - team.purchasedCount} player slots remaining
              </p>
            </div>
          );
        })}
      </section>

      {/* RECENT PURCHASES */}
      <section className="mt-10">
        <h2 className="text-2xl font-bold mb-4">
          RECENT AUCTION RESULTS
        </h2>

        <div className="bg-[#131D30] rounded-xl overflow-hidden">
          {history.slice(0, 8).map((purchase) => (
            <div
              key={purchase.id}
              className="flex justify-between items-center gap-3 p-4 border-b border-slate-700"
            >
              <div>
                <p className="font-bold">
                  {purchase.player.playerName}
                </p>
                <p className="text-sm text-slate-400">
                  {purchase.team.teamName}
                </p>
                <p className={`text-xs ${categoryColors[purchase.player.category] || "text-white"}`}>
                  {purchase.player.category}
                </p>
              </div>

              <p className="text-xl font-black text-yellow-400">
                {purchase.purchasePoints} PTS
              </p>
            </div>
          ))}

          {history.length === 0 && (
            <p className="p-6 text-slate-400">
              No auction results yet.
            </p>
          )}
        </div>
      </section>

      <footer className="text-center text-slate-500 text-sm mt-10">
        WHALES SEASON 13 • LIVE AUCTION
      </footer>
    </main>
  );
}

function Stat({
  title,
  value,
}: {
  title: string;
  value: number;
}) {
  return (
    <div className="bg-[#131D30] border border-slate-700 rounded-xl p-4">
      <p className="text-xs text-slate-400">{title}</p>
      <p className="text-3xl font-black text-yellow-400 mt-2">
        {value}
      </p>
    </div>
  );
}
