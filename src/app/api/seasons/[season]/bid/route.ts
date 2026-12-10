import { NextResponse } from "next/server";

import { isPrismaConflict } from "@/lib/prisma-errors";
import { prisma } from "@/lib/prisma";
import { MAX_SQUAD_SIZE } from "@/lib/season";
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
    const teamId = Number(body.teamId);
    const amount = Number(body.amount);

    if (
      !Number.isInteger(playerId) ||
      !Number.isInteger(teamId) ||
      !Number.isInteger(amount) ||
      playerId <= 0 ||
      teamId <= 0 ||
      amount <= 0
    ) {
      return NextResponse.json(
        { message: "Enter a valid team and whole bid amount." },
        { status: 400 },
      );
    }

    const bid = await prisma.$transaction(
      async (tx) => {
        const state = await tx.seasonAuctionState.findUnique({
          where: { season },
        });

        if (
          !state ||
          state.currentPlayerId !== playerId ||
          state.auctionStatus !== "LIVE"
        ) {
          throw new Error("Bidding is not open for this player.");
        }

        const player = await tx.seasonPlayer.findFirst({
          where: { id: playerId, season },
        });

        if (!player) {
          throw new Error(`Player not found in Season ${season}.`);
        }

        if (player.status !== "AVAILABLE") {
          throw new Error("This player is no longer available.");
        }

        const team = await tx.seasonTeam.findFirst({
          where: { id: teamId, season },
          include: { purchases: true },
        });

        if (!team) {
          throw new Error(`Team not found in Season ${season}.`);
        }

        if (team.purchases.length >= MAX_SQUAD_SIZE) {
          throw new Error(
            `${team.teamName} already has ${MAX_SQUAD_SIZE} players.`,
          );
        }

        const spent = team.purchases.reduce(
          (sum, purchase) => sum + purchase.purchasePoints,
          0,
        );
        const remaining = team.initialPurse - spent;

        if (amount > remaining) {
          throw new Error(
            `Insufficient purse. ${team.teamName} has ${remaining} points left.`,
          );
        }

        const highest = await tx.seasonBid.findFirst({
          where: { season, playerId },
          orderBy: { sequence: "desc" },
        });

        if (highest) {
          if (highest.teamId === teamId) {
            throw new Error(
              `${team.teamName} is already the highest bidder. Wait for another team to bid.`,
            );
          }

          if (amount <= highest.amount) {
            throw new Error(
              `Bid must be higher than the current ${highest.amount} points.`,
            );
          }
        }

        const sequence = (highest?.sequence ?? 0) + 1;

        return tx.seasonBid.create({
          data: {
            season,
            playerId,
            teamId,
            amount,
            sequence,
          },
          include: { team: true },
        });
      },
      { isolationLevel: "Serializable" },
    );

    return NextResponse.json({
      success: true,
      message: `${bid.team.teamName} bid ${bid.amount} points.`,
      bid: {
        id: bid.id,
        amount: bid.amount,
        sequence: bid.sequence,
        createdAt: bid.createdAt,
        team: { id: bid.team.id, teamName: bid.team.teamName },
      },
    });
  } catch (error) {
    if (isPrismaConflict(error)) {
      return NextResponse.json(
        {
          message:
            "Another bid was just placed. The screen will refresh — try again.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "Unable to place the bid",
      },
      { status: 400 },
    );
  }
}
