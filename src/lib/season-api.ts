import { NextResponse } from "next/server";

import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getActiveSeason, isSeasonEditable } from "@/lib/season-data";

export function parseSeasonParam(
  value: string | string[] | undefined,
): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number(raw);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

type SeasonWriteGuard =
  | { ok: true; activeSeason: number }
  | { ok: false; response: NextResponse };

/**
 * Every write must (a) come from an authenticated admin and (b) target the
 * newest season. All older seasons are permanently read-only.
 */
export async function guardSeasonWrite(
  season: number,
): Promise<SeasonWriteGuard> {
  const authenticated = await isAdminAuthenticated();

  if (!authenticated) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Unauthorized. Admin login required." },
        { status: 401 },
      ),
    };
  }

  const activeSeason = await getActiveSeason();

  if (!isSeasonEditable(season, activeSeason)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          message: `Season ${season} is archived and read-only. Only Season ${activeSeason} can be edited.`,
        },
        { status: 403 },
      ),
    };
  }

  return { ok: true, activeSeason };
}

export function unauthorized() {
  return NextResponse.json(
    { message: "Unauthorized. Admin login required." },
    { status: 401 },
  );
}
