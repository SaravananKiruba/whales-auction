import { NextResponse } from "next/server";

import { getSeasonHistory } from "@/lib/season-data";
import { parseSeasonParam } from "@/lib/season-api";

type RouteContext = {
  params: Promise<{ season: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { season: seasonParam } = await context.params;
  const season = parseSeasonParam(seasonParam);

  if (!season) {
    return NextResponse.json(
      { message: "Invalid season." },
      { status: 400 },
    );
  }

  try {
    const players = await getSeasonHistory(season);

    return NextResponse.json(
      { season, players },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(`Season ${season} bid history error:`, error);

    return NextResponse.json(
      { message: "Unable to load bid history" },
      { status: 500 },
    );
  }
}
