import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export async function POST() {
  try {
    const authenticated = await isAdminAuthenticated();

    if (!authenticated) {
      return NextResponse.json(
        { message: "Unauthorized. Admin login required." },
        { status: 401 },
      );
    }
    await prisma.$transaction(async (tx) => {
      // Delete all auction purchases
      await tx.purchase.deleteMany();

      // Reset all players
      await tx.player.updateMany({
        data: {
          status: "AVAILABLE",
        },
      });

      // Reset current auction state
      await tx.auctionState.upsert({
        where: { id: 1 },
        update: {
          currentPlayerId: null,
          auctionStatus: "NOT_STARTED",
        },
        create: {
          id: 1,
          currentPlayerId: null,
          auctionStatus: "NOT_STARTED",
        },
      });

      // Reset team budgets
      await tx.team.updateMany({
        data: {
          initialPurse: 30,
        },
      });
    });

    return NextResponse.json({
      success: true,
      message: "Auction successfully reset. All 40 players are available.",
    });
  } catch {
    return NextResponse.json(
      { message: "Unable to reset auction" },
      { status: 500 },
    );
  }
}
