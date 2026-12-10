import { NextResponse } from "next/server";

import { isPrismaConflict } from "@/lib/prisma-errors";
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

    const result = await prisma.$transaction(
      async (tx) => {
        const state = await tx.seasonAuctionState.upsert({
          where: { season },
          update: {},
          create: { season },
        });

        if (state.currentPlayerId === playerId) {
          return { player: null, alreadyOpen: true };
        }

        if (state.currentPlayerId !== null) {
          throw new Error("Finish the current player's bidding first.");
        }

        const player = await tx.seasonPlayer.findFirst({
          where: { id: playerId, season },
        });

        if (!player) {
          throw new Error(`Player not found in Season ${season}.`);
        }

        if (player.status !== "AVAILABLE") {
          throw new Error("This player is not available for bidding.");
        }

        // A player can only sit in the bidding pool once. Remove any leftover
        // bids from an interrupted round so a fresh round starts clean.
        await tx.seasonBid.deleteMany({
          where: { season, playerId },
        });

        await tx.seasonAuctionState.update({
          where: { season },
          data: {
            currentPlayerId: playerId,
            auctionStatus: "LIVE",
          },
        });

        return { player, alreadyOpen: false };
      },
      { isolationLevel: "Serializable" },
    );

    if (result.alreadyOpen) {
      return NextResponse.json({
        success: true,
        message: "Bidding is already open for this player.",
      });
    }

    return NextResponse.json({
      success: true,
      message: `${result.player?.playerName} is now live for bidding.`,
    });
  } catch (error) {
    if (isPrismaConflict(error)) {
      return NextResponse.json(
        { message: "Another update just happened. Please refresh and retry." },
        { status: 409 },
      );
    }

    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "Unable to open bidding",
      },
      { status: 400 },
    );
  }
}
