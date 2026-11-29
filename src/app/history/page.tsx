
"use client";

import { useEffect, useState } from "react";

type Purchase = {
  id: number;
  purchasePoints: number;
  purchasedAt: string;
  team: { teamName: string };
  player: {
    playerNumber: number;
    playerName: string;
    category: string;
  };
};

export default function History() {
  const [data, setData] = useState<Purchase[]>([]);
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);

  async function load() {
    const res = await fetch("/api/auction/history", {
      cache: "no-store",
    });

    if (res.ok) {
      setData(await res.json());
    }
  }

  useEffect(() => {
    async function initialize() {
      try {
        const [authResponse] = await Promise.all([
          fetch("/api/admin/me", { cache: "no-store" }),
          load(),
        ]);

        const authData = await authResponse.json();
        setIsAdmin(authData.authenticated === true);
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthChecked(true);
      }
    }

    initialize();
  }, []);

  async function undoPurchase(item: Purchase) {
    if (!isAdmin) return;

    const confirmed = window.confirm(
      `Undo ${item.player.playerName} purchased by ${item.team.teamName} for ${item.purchasePoints} points?`
    );

    if (!confirmed) return;

    setLoadingId(item.id);
    setMessage("");

    try {
      const res = await fetch("/api/auction/undo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          purchaseId: item.id,
        }),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.message || "Undo failed");
      }

      setMessage("Purchase successfully reversed.");
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Something went wrong"
      );
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6">
      <h1 className="text-3xl font-bold text-yellow-400">
        AUCTION HISTORY
      </h1>

      <p className="text-slate-400 mt-2">
        Whales Season 13 - Completed Purchases
      </p>

      {message && (
        <p className="mt-4 rounded-lg bg-slate-800 p-3 text-sm">
          {message}
        </p>
      )}

      <div className="mt-8 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-800">
              <th className="p-3">S.No</th>
              <th className="p-3">Player</th>
              <th className="p-3">Category</th>
              <th className="p-3">Winning Team</th>
              <th className="p-3">Points</th>

              {authChecked && isAdmin && (
                <th className="p-3">Action</th>
              )}
            </tr>
          </thead>

          <tbody>
            {data.map((item) => (
              <tr key={item.id} className="border-b border-slate-800">
                <td className="p-3">{item.player.playerNumber}</td>
                <td className="p-3">{item.player.playerName}</td>
                <td className="p-3">{item.player.category}</td>
                <td className="p-3">{item.team.teamName}</td>

                <td className="p-3 text-yellow-400 font-bold">
                  {item.purchasePoints}
                </td>

                {authChecked && isAdmin && (
                  <td className="p-3">
                    <button
                      onClick={() => undoPurchase(item)}
                      disabled={loadingId !== null}
                      className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
                    >
                      {loadingId === item.id ? "Undoing..." : "Undo"}
                    </button>
                  </td>
                )}
              </tr>
            ))}

            {data.length === 0 && (
              <tr>
                <td
                  colSpan={authChecked && isAdmin ? 6 : 5}
                  className="p-6 text-center text-slate-400"
                >
                  No purchases yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-5 text-slate-400">
        Total sold players: {data.length}
      </p>
    </main>
  );
}
