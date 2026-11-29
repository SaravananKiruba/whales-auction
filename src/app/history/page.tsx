
"use client";

import { useEffect, useState } from "react";

type Purchase = {
  id: number;
  purchasePoints: number;
  purchasedAt: string;
  team: { teamName: string };
  player: {
    playerName: string;
    category: string;
  };
};

export default function History() {
  const [data, setData] = useState<Purchase[]>([]);

  async function load() {
    const res = await fetch("/api/auction/history", {
      cache: "no-store",
    });
    if (res.ok) setData(await res.json());
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6">
      <h1 className="text-3xl font-bold text-yellow-400">
        AUCTION HISTORY
      </h1>

      <p className="text-slate-400 mt-2">
        Whales Season 13 - Completed Purchases
      </p>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-800">
              <th className="p-3">Player</th>
              <th className="p-3">Category</th>
              <th className="p-3">Winning Team</th>
              <th className="p-3">Points</th>
            </tr>
          </thead>
          <tbody>
            {data.map((item) => (
              <tr key={item.id} className="border-b border-slate-800">
                <td className="p-3">{item.player.playerName}</td>
                <td className="p-3">{item.player.category}</td>
                <td className="p-3">{item.team.teamName}</td>
                <td className="p-3 text-yellow-400 font-bold">
                  {item.purchasePoints}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-5 text-slate-400">
        Total sold players: {data.length}
      </p>
    </main>
  );
}
