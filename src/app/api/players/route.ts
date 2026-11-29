
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export async function POST(request: Request) {
  try {
    const authenticated = await isAdminAuthenticated();

    if (!authenticated) {
      return NextResponse.json(
        { message: "Unauthorized. Admin login required." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const playerNumber = Number(body.playerNumber);
    const playerName = String(body.playerName || "").trim();
    const category = String(body.category || "").toUpperCase();

    const validCategories = ["DIAMOND", "GOLD", "SILVER", "COPPER"];

    if (!Number.isInteger(playerNumber) || playerNumber <= 0) {
      return NextResponse.json(
        { message: "Enter a valid serial number." },
        { status: 400 }
      );
    }

    if (!playerName) {
      return NextResponse.json(
        { message: "Player name is required." },
        { status: 400 }
      );
    }

    if (!validCategories.includes(category)) {
      return NextResponse.json(
        { message: "Select a valid category." },
        { status: 400 }
      );
    }

    const player = await prisma.player.create({
      data: {
        playerNumber,
        playerName,
        category: category as "DIAMOND" | "GOLD" | "SILVER" | "COPPER",
      },
    });

    return NextResponse.json({
      success: true,
      message: "Player added successfully.",
      player,
    });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { message: "This serial number already exists." },
        { status: 409 }
      );
    }

    console.error("Add player error:", error);

    return NextResponse.json(
      { message: "Unable to add player." },
      { status: 500 }
    );
  }
}
