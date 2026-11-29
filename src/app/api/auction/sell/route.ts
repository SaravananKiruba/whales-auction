import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export async function POST(request: NextRequest) {
  try {
    const authenticated = await isAdminAuthenticated();

    if (!authenticated) {
      return NextResponse.json(
        { message: "Unauthorized. Admin login required." },
        { status: 401 },
      );
    }
    const body = await request.json();

    const teamId = Number(body.teamId);
    const playerId = Number(body.playerId);
    const points = Number(body.points);

    if (
      !Number.isInteger(teamId) ||
      !Number.isInteger(playerId) ||
      !Number.isInteger(points) ||
      points <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid purchase details" },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const team = await tx.team.findUnique({
          where: { id: teamId },
          include: { purchases: true },
        });

        const player = await tx.player.findUnique({
          where: { id: playerId },
        });

        if (!team || !player) {
          throw new Error("Team or player not found");
        }

        if (player.status !== "AVAILABLE") {
          throw new Error("Player is not available");
        }

        if (team.purchases.length >= 5) {
          throw new Error("Team already has 5 auction players");
        }

        const spent = team.purchases.reduce(
          (sum, purchase) => sum + purchase.purchasePoints,
          0,
        );

        const remaining = team.initialPurse - spent;

        if (points > remaining) {
          throw new Error("Insufficient team purse");
        }

        // Claim player only if still available
        const claimed = await tx.player.updateMany({
          where: {
            id: playerId,
            status: "AVAILABLE",
          },
          data: {
            status: "SOLD",
          },
        });

        if (claimed.count !== 1) {
          throw new Error("Player has already been sold");
        }

        const purchase = await tx.purchase.create({
          data: {
            teamId,
            playerId,
            purchasePoints: points,
          },
        });

        return {
          purchase,
          teamName: team.teamName,
          remainingPurse: remaining - points,
        };
      },
      {
        isolationLevel: "Serializable",
      },
    );

    return NextResponse.json({
      success: true,
      message: "Player sold successfully",
      data: result,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Auction purchase failed",
      },
      { status: 400 },
    );
  }
}
