import { NextResponse } from "next/server";

import { isPrismaConflict } from "@/lib/prisma-errors";
import { prisma } from "@/lib/prisma";
import { MAX_SQUAD_SIZE } from "@/lib/season";
import { guardSeasonWrite, parseSeasonParam } from "@/lib/season-api";

type RouteContext = {
  params: Promise<{ season: string }>;
};

type FinalizeAction = "SOLD" | "UNSOLD";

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
    const action = String(body.action || "").toUpperCase() as FinalizeAction;

    if (!Number.isInteger(playerId) || playerId <= 0) {
      return NextResponse.json(
        { message: "Select a valid player." },
        { status: 400 },
      );
    }

    if (action !== "SOLD" && action !== "UNSOLD") {
      return NextResponse.json(
        { message: "Invalid action." },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const state = await tx.seasonAuctionState.findUnique({
          where: { season },
        });

        if (!state || state.currentPlayerId !== playerId) {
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

        if (action === "UNSOLD") {
          await tx.seasonPlayer.update({
            where: { id: playerId },
            data: { status: "UNSOLD" },
          });

          await tx.seasonAuctionState.update({
            where: { season },
            data: { currentPlayerId: null, auctionStatus: "LIVE" },
          });

          return {
            action,
            playerName: player.playerName,
            teamName: null as string | null,
            points: null as number | null,
          };
        }

        const highest = await tx.seasonBid.findFirst({
          where: { season, playerId },
          orderBy: { sequence: "desc" },
          include: { team: true },
        });

        if (!highest) {
          throw new Error(
            "Place at least one bid before marking this player as sold.",
          );
        }

        const team = await tx.seasonTeam.findFirst({
          where: { id: highest.teamId, season },
          include: { purchases: true },
        });

        if (!team) {
          throw new Error(`Winning team not found in Season ${season}.`);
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

        if (highest.amount > team.initialPurse - spent) {
          throw new Error(`${team.teamName} does not have enough purse left.`);
        }

        await tx.seasonBid.updateMany({
          where: { season, playerId },
          data: { isWinning: false },
        });

        await tx.seasonBid.update({
          where: { id: highest.id },
          data: { isWinning: true },
        });

        await tx.seasonPurchase.create({
          data: {
            season,
            teamId: highest.teamId,
            playerId,
            purchasePoints: highest.amount,
          },
        });

        await tx.seasonPlayer.update({
          where: { id: playerId },
          data: { status: "SOLD" },
        });

        await tx.seasonAuctionState.update({
          where: { season },
          data: { currentPlayerId: null, auctionStatus: "LIVE" },
        });

        return {
          action,
          playerName: player.playerName,
          teamName: team.teamName,
          points: highest.amount,
        };
      },
      { isolationLevel: "Serializable" },
    );

    return NextResponse.json({
      success: true,
      message:
        result.action === "SOLD"
          ? `${result.playerName} SOLD to ${result.teamName} for ${result.points} points.`
          : `${result.playerName} marked as UNSOLD.`,
      result,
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
          error instanceof Error
            ? error.message
            : "Unable to close this bid",
      },
      { status: 400 },
    );
  }
}
