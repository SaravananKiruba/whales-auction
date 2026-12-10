import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { guardSeasonWrite, parseSeasonParam } from "@/lib/season-api";

type RouteContext = {
  params: Promise<{ season: string }>;
};

/**
 * Clears the auction results of the editable season and makes every player
 * available again. Teams and the player roster are kept. Archived seasons are
 * rejected by the write guard.
 */
export async function POST(_request: Request, context: RouteContext) {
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
    const result = await prisma.$transaction(async (tx) => {
      const deletedBids = await tx.seasonBid.deleteMany({
        where: { season },
      });

      const deletedPurchases = await tx.seasonPurchase.deleteMany({
        where: { season },
      });

      const updatedPlayers = await tx.seasonPlayer.updateMany({
        where: { season },
        data: { status: "AVAILABLE" },
      });

      await tx.seasonAuctionState.upsert({
        where: { season },
        update: { currentPlayerId: null, auctionStatus: "NOT_STARTED" },
        create: {
          season,
          currentPlayerId: null,
          auctionStatus: "NOT_STARTED",
        },
      });

      return {
        bids: deletedBids.count,
        purchases: deletedPurchases.count,
        players: updatedPlayers.count,
      };
    });

    return NextResponse.json({
      success: true,
      message: `Season ${season} reset: ${result.purchases} results and ${result.bids} bids cleared, ${result.players} players available again.`,
      result,
    });
  } catch (error) {
    console.error(`Season ${season} reset error:`, error);

    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Unable to reset the season",
      },
      { status: 500 },
    );
  }
}
