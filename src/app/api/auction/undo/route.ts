import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export async function POST(request: Request) {
  try {
    const authenticated = await isAdminAuthenticated();

    if (!authenticated) {
      return NextResponse.json(
        { message: "Unauthorized. Admin login required." },
        { status: 401 },
      );
    }
    const body = await request.json();
    const purchaseId = Number(body.purchaseId);

    if (!Number.isInteger(purchaseId) || purchaseId <= 0) {
      return NextResponse.json(
        { message: "Invalid purchase ID" },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const purchase = await tx.purchase.findUnique({
        where: { id: purchaseId },
        include: {
          team: true,
          player: true,
        },
      });

      if (!purchase) {
        throw new Error("Purchase not found. It may already be reversed.");
      }

      // Restore player to AVAILABLE
      await tx.player.update({
        where: { id: purchase.playerId },
        data: { status: "AVAILABLE" },
      });

      // Remove purchase record (refunds points automatically
      // because remaining purse is calculated from purchases)
      await tx.purchase.delete({
        where: { id: purchaseId },
      });

      return {
        playerName: purchase.player.playerName,
        teamName: purchase.team.teamName,
        refundedPoints: purchase.purchasePoints,
      };
    });

    return NextResponse.json({
      success: true,
      message: `${result.playerName} purchase reversed successfully`,
      ...result,
    });
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "Unable to reverse purchase",
      },
      { status: 400 },
    );
  }
}
