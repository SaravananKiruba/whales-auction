"use client";

import { useEffect, useState } from "react";
import jsPDF from "jspdf";

import type { SeasonSnapshot, SeasonTeamRow } from "@/lib/season-types";
import { useSeasonSelection } from "@/lib/use-season";

export default function TeamSquads() {
  const {
    seasons,
    season,
    selectSeason,
    loading: seasonsLoading,
  } = useSeasonSelection();

  const [snapshotState, setSnapshot] = useState<SeasonSnapshot | null>(null);
  const [selected, setSelected] = useState("");

  useEffect(() => {
    if (!season) return;

    let active = true;

    async function load() {
      try {
        const response = await fetch(`/api/seasons/${season}/state`, {
          cache: "no-store",
        });

        if (!response.ok) return;

        const data = (await response.json()) as SeasonSnapshot;

        if (!active) return;

        setSnapshot(data);
        setSelected((current) => {
          if (current && data.teams.some((t) => String(t.id) === current)) {
            return current;
          }
          return data.teams[0] ? String(data.teams[0].id) : "";
        });
      } catch {
        // Keep the last snapshot; the screen is informational.
      }
    }

    const initial = setTimeout(load, 0);
    const timer = setInterval(load, 5000);

    return () => {
      active = false;
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [season]);

  const snapshot = snapshotState?.season === season ? snapshotState : null;

  const team: SeasonTeamRow | undefined = snapshot?.teams.find(
    (row) => String(row.id) === selected,
  );

  const label = snapshot?.label ?? (season ? `Season ${season}` : "Season");

  function downloadPDF() {
    if (!team) return;

    const pdf = new jsPDF();

    pdf.setFontSize(20);
    pdf.text(`WHALES ${label.toUpperCase()}`, 15, 20);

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
      ...team.players.map((player) => ({
        name: player.playerName,
        category: player.category,
        points: String(player.points),
      })),
    ];

    rows.forEach((row, index) => {
      pdf.text(
        `${index + 1}. ${row.name} | ${row.category} | ${row.points} points`,
        15,
        y,
      );
      y += 9;
    });

    y += 8;
    pdf.text(`Total Spent: ${team.spent} points`, 15, y);
    y += 9;
    pdf.text(`Remaining Purse: ${team.remaining} points`, 15, y);
    y += 9;
    pdf.text(`Auction Players: ${team.purchasedCount}/5`, 15, y);

    pdf.save(
      `${label.replace(/\s+/g, "-")}-${team.teamName.replace(/\s+/g, "-")}-squad.pdf`,
    );
  }

  return (
    <main className="min-h-screen bg-[#060a14] text-white p-6">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <h1 className="text-3xl font-black text-yellow-400">
              WHALES {label.toUpperCase()}
            </h1>
            <h2 className="mt-1 text-xl">Team Squads</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={season ?? ""}
              onChange={(event) => selectSeason(Number(event.target.value))}
              disabled={seasonsLoading || seasons.length === 0}
              className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-200 outline-none focus:border-yellow-400"
            >
              {seasons.map((row) => (
                <option key={row.season} value={row.season}>
                  Season {row.season} · {row.editable ? "Active" : "Archived"}
                </option>
              ))}
              {seasons.length === 0 && <option value="">No seasons</option>}
            </select>
            <a
              href={`/live?season=${season ?? ""}`}
              className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-300 transition hover:border-yellow-400"
            >
              LIVE
            </a>
            <a
              href={`/history?season=${season ?? ""}`}
              className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-300 transition hover:border-yellow-400"
            >
              BIDS
            </a>
          </div>
        </header>

        <div className="mt-6 max-w-xl">
          <label className="block mb-2 text-sm text-slate-300">
            Select Team
          </label>

          <select
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
            className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700"
          >
            {(snapshot?.teams ?? []).map((row) => (
              <option key={row.id} value={row.id}>
                {row.teamName}
              </option>
            ))}
          </select>
        </div>

        {team && (
          <div className="mt-8 max-w-3xl bg-[#0d1526] border border-white/10 rounded-2xl p-6">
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
              ...team.players.map((player) => ({
                name: player.playerName,
                role: player.category,
                points: `${player.points} points`,
              })),
            ].map((player, index) => (
              <div
                key={`squad-${index}`}
                className="flex justify-between gap-3 border-b border-slate-700 py-3"
              >
                <div>
                  <p className="font-semibold">
                    {index + 1}. {player.name}
                  </p>
                  <p className="text-xs text-slate-400">{player.role}</p>
                </div>
                <p className="text-yellow-400">{player.points}</p>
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

        {snapshot && snapshot.teams.length === 0 && (
          <p className="mt-8 text-slate-400">
            This season has no teams yet.
          </p>
        )}
      </div>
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
