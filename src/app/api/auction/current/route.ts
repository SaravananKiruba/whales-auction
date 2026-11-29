
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const state = await prisma.auctionState.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    const player = state.currentPlayerId
      ? await prisma.player.findUnique({
          where: { id: state.currentPlayerId },
        })
      : null;

    return NextResponse.json({
      success: true,
      auctionStatus: state.auctionStatus,
      currentPlayer: player,
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Failed to load auction state" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const playerId =
      body.playerId === null ? null : Number(body.playerId);

    const auctionStatus = body.auctionStatus;

    if (
      !["NOT_STARTED", "LIVE", "COMPLETED"].includes(auctionStatus)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid auction status" },
        { status: 400 }
      );
    }

    if (playerId !== null) {
      if (!Number.isInteger(playerId) || playerId <= 0) {
        return NextResponse.json(
          { success: false, message: "Invalid player ID" },
          { status: 400 }
        );
      }

      const player = await prisma.player.findUnique({
        where: { id: playerId },
      });

      if (!player || player.status !== "AVAILABLE") {
        return NextResponse.json(
          { success: false, message: "Player is not available" },
          { status: 400 }
        );
      }
    }

    const state = await prisma.auctionState.upsert({
      where: { id: 1 },
      update: { currentPlayerId: playerId, auctionStatus },
      create: { id: 1, currentPlayerId: playerId, auctionStatus },
    });

    return NextResponse.json({
      success: true,
      message: "Auction state updated",
      state,
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Failed to update auction state" },
      { status: 500 }
    );
  }
}
