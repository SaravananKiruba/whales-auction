
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const purchases = await prisma.purchase.findMany({
      include: {
        team: true,
        player: true,
      },
      orderBy: {
        purchasedAt: "desc",
      },
    });

    return NextResponse.json(purchases);
  } catch {
    return NextResponse.json(
      { error: "Unable to load auction history" },
      { status: 500 }
    );
  }
}
