import { NextResponse } from "next/server";

import { copySeasonRoster } from "@/lib/season-data";
import { guardSeasonWrite, parseSeasonParam } from "@/lib/season-api";

type RouteContext = {
  params: Promise<{ season: string }>;
};

/**
 * Bootstraps an empty season from another season's teams and players.
 * Used to copy the archived Season 13 roster into Season 14 (or any season).
 */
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
    const body = await request.json().catch(() => ({}));
    const sourceSeason = Number(body.sourceSeason);

    if (!Number.isInteger(sourceSeason) || sourceSeason <= 0) {
      return NextResponse.json(
        { message: "Select a valid source season." },
        { status: 400 },
      );
    }

    if (sourceSeason === season) {
      return NextResponse.json(
        { message: "Source and target season must be different." },
        { status: 400 },
      );
    }

    const result = await copySeasonRoster(sourceSeason, season);

    return NextResponse.json({
      success: true,
      message: `Season ${season} started with ${result.teams} teams and ${result.players} players copied from Season ${sourceSeason}.`,
      result,
    });
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Unable to copy the season roster",
      },
      { status: 400 },
    );
  }
}
