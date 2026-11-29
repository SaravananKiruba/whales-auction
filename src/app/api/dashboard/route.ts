
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const teams = await prisma.team.findMany({
      include: {
        purchases: {
          include: {
            player: true,
          },
        },
      },
      orderBy: {
        id: "asc",
      },
    });

    const players = await prisma.player.findMany({
      orderBy: {
        playerNumber: "asc",
      },
    });

    const result = teams.map((team) => {
      const spent = team.purchases.reduce(
        (total, purchase) => total + purchase.purchasePoints,
        0
      );

      return {
        id: team.id,
        teamName: team.teamName,
        captain: team.captainName,
        iconPlayer: team.iconPlayerName,
        initialPurse: team.initialPurse,
        spent,
        remaining: team.initialPurse - spent,
        purchasedCount: team.purchases.length,
        players: team.purchases,
      };
    });

    return NextResponse.json({
      teams: result,
      players,
      totalTeams: teams.length,
      totalPlayers: players.length,
      soldPlayers: players.filter((p) => p.status === "SOLD").length,
      availablePlayers: players.filter(
        (p) => p.status === "AVAILABLE"
      ).length,
    });
  } catch {
    return NextResponse.json(
      { error: "Dashboard loading failed" },
      { status: 500 }
    );
  }
}
