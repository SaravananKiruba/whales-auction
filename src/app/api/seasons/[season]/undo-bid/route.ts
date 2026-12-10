import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { guardSeasonWrite, parseSeasonParam } from "@/lib/season-api";

type RouteContext = {
  params: Promise<{ season: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const { season: seasonParam } = await context.params;
  const season = parseSeasonParam(seasonParam);

  if (!season) {
    return NextResponse.json(
      { message: "Invalid season." },
      { status: 400 },
    );
  }

  const guard = await guardSeasonWrite(season);

  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const playerId = Number(body.playerId);

    if (!Number.isInteger(playerId) || playerId <= 0) {
      return NextResponse.json(
        { message: "Select a valid player." },
        { status: 400 },
      );
    }

    const removed = await prisma.$transaction(async (tx) => {
      const state = await tx.seasonAuctionState.findUnique({
        where: { season },
      });

      if (!state || state.currentPlayerId !== playerId) {
        throw new Error("Bidding is not open for this player.");
      }

      const highest = await tx.seasonBid.findFirst({
        where: { season, playerId },
        orderBy: { sequence: "desc" },
        include: { team: true },
      });

      if (!highest) {
        throw new Error("There are no bids to undo.");
      }

      if (highest.isWinning) {
        throw new Error("The winning bid cannot be undone.");
      }

      await tx.seasonBid.delete({ where: { id: highest.id } });

      return highest;
    });

    return NextResponse.json({
      success: true,
      message: `Removed ${removed.team.teamName}'s ${removed.amount}-point bid.`,
    });
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "Unable to undo the bid",
      },
      { status: 400 },
    );
  }
}
