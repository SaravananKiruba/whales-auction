import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/admin-auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const authenticated = await isAdminAuthenticated();

    if (!authenticated) {
      return NextResponse.json(
        { message: "Unauthorized. Admin login required." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const playerId = Number(id);

    if (!Number.isInteger(playerId) || playerId <= 0) {
      return NextResponse.json(
        { message: "Invalid player ID." },
        { status: 400 }
      );
    }

    const player = await prisma.player.findUnique({
      where: { id: playerId },
      include: { purchase: true },
    });

    if (!player) {
      return NextResponse.json(
        { message: "Player not found." },
        { status: 404 }
      );
    }

    if (player.purchase || player.status === "SOLD") {
      return NextResponse.json(
        { message: "This player has an auction purchase record and cannot be deleted. Undo the sale first." },
        { status: 409 }
      );
    }

    await prisma.player.delete({ where: { id: playerId } });

    return NextResponse.json({
      success: true,
      message: "Player permanently deleted.",
    });
  } catch (error) {
    console.error("Delete player error:", error);
    return NextResponse.json(
      { message: "Unable to delete player." },
      { status: 500 }
    );
  }
}
