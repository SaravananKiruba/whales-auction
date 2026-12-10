import { NextResponse } from "next/server";

import { getSeasonList } from "@/lib/season-data";

export async function GET() {
  try {
    const data = await getSeasonList();

    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Season list error:", error);

    return NextResponse.json(
      { message: "Unable to load seasons" },
      { status: 500 },
    );
  }
}
