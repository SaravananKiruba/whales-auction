import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { guardSeasonWrite, parseSeasonParam } from "@/lib/season-api";

type RouteContext = {
  params: Promise<{ season: string; id: string }>;
};

export async function DELETE(_request: Request, context: RouteContext) {
  const { season: seasonParam, id } = await context.params;
  const season = parseSeasonParam(seasonParam);
  const playerId = Number(id);

  if (!season || !Number.isInteger(playerId) || playerId <= 0) {
    return NextResponse.json(
      { message: "Invalid player or season." },
      { status: 400 },
    );
  }

  const guard = await guardSeasonWrite(season);

  if (!guard.ok) return guard.response;

  try {
    const player = await prisma.seasonPlayer.findFirst({
      where: { id: playerId, season },
      include: {
        purchase: true,
        _count: { select: { bids: true } },
      },
    });

    if (!player) {
      return NextResponse.json(
        { message: `Player not found in Season ${season}.` },
        { status: 404 },
      );
    }

    if (player.purchase || player.status === "SOLD") {
      return NextResponse.json(
        {
          message:
            "This player has an auction purchase record and cannot be deleted.",
        },
        { status: 409 },
      );
    }

    if (player._count.bids > 0) {
      return NextResponse.json(
        {
          message:
            "This player has bid history and cannot be deleted. Reset the season first if you want a clean test.",
        },
        { status: 409 },
      );
    }

    await prisma.seasonPlayer.delete({ where: { id: playerId } });

    return NextResponse.json({
      success: true,
      message: `Player removed from Season ${season}.`,
    });
  } catch (error) {
    console.error(`Delete Season ${season} player error:`, error);

    return NextResponse.json(
      { message: "Unable to delete the player." },
      { status: 500 },
    );
  }
}
