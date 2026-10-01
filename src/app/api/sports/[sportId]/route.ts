import { NextResponse } from "next/server";
import { sportsCatalog } from "@/data/sports";

type RouteParams = {
  params: Promise<{ sportId: string }>;
};

export async function GET(request: Request, { params }: RouteParams) {
  const { sportId } = await params;
  const normalized = sportId.toLowerCase();
  const sport = sportsCatalog.find(
    (s) => s.name.toLowerCase() === normalized || s.name.toLowerCase().replace(/\s+/g, "-") === normalized
  );

  if (!sport) {
    return NextResponse.json({ success: false, message: "Sport not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true, data: sport });
}

export async function PUT(request: Request, { params }: RouteParams) {
  const { sportId } = await params;
  const body = await request.json();
  return NextResponse.json({
    success: true,
    message: `Sport ${sportId} updated successfully`,
    data: body,
  });
}

export async function DELETE(request: Request, { params }: RouteParams) {
  const { sportId } = await params;
  return NextResponse.json({
    success: true,
    message: `Sport ${sportId} deleted successfully`,
  });
}
