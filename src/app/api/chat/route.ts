import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "Ponyo chat is currently unavailable." }, { status: 404 });
}
