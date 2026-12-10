import { NextResponse } from "next/server";

import { isPrismaConflict } from "@/lib/prisma-errors";
import { prisma } from "@/lib/prisma";
import {
  PLAYER_CATEGORIES,
  type PlayerCategory,
} from "@/lib/season";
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
    const playerNumber = Number(body.playerNumber);
    const playerName = String(body.playerName || "").trim();
    const category = String(body.category || "").toUpperCase();

    if (!Number.isInteger(playerNumber) || playerNumber <= 0) {
      return NextResponse.json(
        { message: "Enter a valid serial number." },
        { status: 400 },
      );
    }

    if (!playerName) {
      return NextResponse.json(
        { message: "Player name is required." },
        { status: 400 },
      );
    }

    if (!(PLAYER_CATEGORIES as readonly string[]).includes(category)) {
      return NextResponse.json(
        { message: "Select a valid category." },
        { status: 400 },
      );
    }

    const player = await prisma.seasonPlayer.create({
      data: {
        season,
        playerNumber,
        playerName,
        category: category as PlayerCategory,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Player added to Season ${season}.`,
      player,
    });
  } catch (error) {
    if (isPrismaConflict(error)) {
      return NextResponse.json(
        {
          message: `Serial number already exists in Season ${season}.`,
        },
        { status: 409 },
      );
    }

    console.error(`Add Season ${season} player error:`, error);

    return NextResponse.json(
      { message: "Unable to add the player." },
      { status: 500 },
    );
  }
}
