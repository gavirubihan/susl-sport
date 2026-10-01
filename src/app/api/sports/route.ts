import { NextResponse } from "next/server";
import { sportsCatalog } from "@/data/sports";

export async function GET() {
  return NextResponse.json({
    success: true,
    data: sportsCatalog,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    return NextResponse.json({
      success: true,
      message: "Sport created successfully",
      data: body,
    });
  } catch {
    return NextResponse.json({ success: false, message: "Invalid payload" }, { status: 400 });
  }
}
