import { NextResponse } from "next/server";

import { isAdminAuthenticated } from "@/lib/admin-auth";
import { copySeasonRoster, getActiveSeason } from "@/lib/season-data";

/**
 * Creates the next season (active + 1) from the current active season's
 * teams and players. The previous season automatically becomes read-only.
 */
export async function POST() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json(
      { message: "Unauthorized. Admin login required." },
      { status: 401 },
    );
  }

  try {
    const activeSeason = await getActiveSeason();
    const nextSeason = activeSeason + 1;

    const result = await copySeasonRoster(activeSeason, nextSeason);

    return NextResponse.json({
      success: true,
      message: `Season ${nextSeason} created from Season ${activeSeason} (${result.teams} teams, ${result.players} players). Season ${activeSeason} is now read-only.`,
      season: nextSeason,
      result,
    });
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Unable to start the next season",
      },
      { status: 400 },
    );
  }
}
