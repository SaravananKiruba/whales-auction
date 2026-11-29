
"use client";

import { useEffect, useState } from "react";
import jsPDF from "jspdf";

type Purchase = {
  id: number;
  purchasePoints: number;
  player: {
    playerName: string;
    category: string;
  };
};

type Team = {
  id: number;
  teamName: string;
  captain: string;
  iconPlayer: string;
  spent: number;
  remaining: number;
  purchasedCount: number;
  players: Purchase[];
};

export default function TeamSquads() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [selected, setSelected] = useState("");

  useEffect(() => {
    fetch("/api/dashboard", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setTeams(data.teams);
        if (data.teams.length) {
          setSelected(String(data.teams[0].id));
        }
      });
  }, []);

  const team = teams.find((t) => String(t.id) === selected);

  function downloadPDF() {
    if (!team) return;

    const pdf = new jsPDF();

    pdf.setFontSize(20);
    pdf.text("WHALES SEASON 13", 15, 20);

    pdf.setFontSize(16);
    pdf.text(team.teamName, 15, 32);

    pdf.setFontSize(11);
    pdf.text(`Captain: ${team.captain}`, 15, 45);
    pdf.text(`Icon Player: ${team.iconPlayer}`, 15, 53);

    let y = 70;

    pdf.setFontSize(12);
    pdf.text("Squad Players", 15, y);
    y += 12;

    pdf.setFontSize(10);

    const rows = [
      { name: team.captain, category: "Captain", points: "-" },
      { name: team.iconPlayer, category: "Icon Player", points: "-" },
      ...team.players.map((p) => ({
        name: p.player.playerName,
        category: p.player.category,
        points: String(p.purchasePoints),
      })),
    ];

    rows.forEach((p, index) => {
      pdf.text(
        `${index + 1}. ${p.name} | ${p.category} | ${p.points} points`,
        15,
        y
      );
      y += 9;
    });

    y += 8;
    pdf.text(`Total Spent: ${team.spent} points`, 15, y);
    y += 9;
    pdf.text(`Remaining Purse: ${team.remaining} points`, 15, y);
    y += 9;
    pdf.text(`Auction Players: ${team.purchasedCount}/5`, 15, y);

    pdf.save(`${team.teamName.replace(/\s+/g, "-")}-squad.pdf`);
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6">
      <h1 className="text-3xl font-bold text-yellow-400">
        WHALES SEASON 13
      </h1>

      <h2 className="text-xl mt-2 mb-6">Team Squads</h2>

      <div className="max-w-xl">
        <label className="block mb-2">Select Team</label>

        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="w-full p-3 rounded bg-slate-800"
        >
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.teamName}
            </option>
          ))}
        </select>
      </div>

      {team && (
        <div className="mt-8 max-w-3xl bg-slate-900 border border-slate-700 rounded-xl p-6">
          <h2 className="text-2xl font-bold text-yellow-400">
            {team.teamName}
          </h2>

          <p className="mt-3">Captain: {team.captain}</p>
          <p>Icon Player: {team.iconPlayer}</p>

          <div className="grid grid-cols-3 gap-3 my-6">
            <Stat label="Spent" value={team.spent} />
            <Stat label="Remaining" value={team.remaining} />
            <Stat label="Purchased" value={`${team.purchasedCount}/5`} />
          </div>

          <h3 className="font-bold mb-3">Complete Squad</h3>

          {[
            { name: team.captain, role: "Captain", points: "-" },
            { name: team.iconPlayer, role: "Icon Player", points: "-" },
            ...team.players.map((p) => ({
              name: p.player.playerName,
              role: p.player.category,
              points: `${p.purchasePoints} points`,
            })),
          ].map((p, index) => (
            <div
              key={index}
              className="flex justify-between gap-3 border-b border-slate-700 py-3"
            >
              <div>
                <p className="font-semibold">{index + 1}. {p.name}</p>
                <p className="text-xs text-slate-400">{p.role}</p>
              </div>
              <p className="text-yellow-400">{p.points}</p>
            </div>
          ))}

          {Array.from({
            length: 5 - team.purchasedCount,
          }).map((_, index) => (
            <div
              key={`empty-${index}`}
              className="py-3 border-b border-slate-700 text-slate-500"
            >
              Pending Player Slot
            </div>
          ))}

          <button
            onClick={downloadPDF}
            className="mt-6 w-full bg-yellow-500 text-black font-bold p-3 rounded-lg"
          >
            Download Team PDF
          </button>
        </div>
      )}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-slate-800 rounded-lg p-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="text-xl font-bold text-yellow-400">{value}</p>
    </div>
  );
}
