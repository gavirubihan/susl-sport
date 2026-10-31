import { NextResponse } from "next/server";
import { sportsCatalog } from "@/data/sports";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const DATA_FILE_PATH = path.join(process.cwd(), "src", "data", "sportDetailsStore.json");

function getPersistedStore(): Record<string, Record<string, unknown>> {
  try {
    if (fs.existsSync(DATA_FILE_PATH)) {
      const content = fs.readFileSync(DATA_FILE_PATH, "utf-8");
      return JSON.parse(content) || {};
    }
  } catch (err) {
    console.warn("Failed to read sportDetailsStore.json:", err);
  }
  return {};
}

export async function GET() {
  const store = getPersistedStore();
  const mergedCatalog = sportsCatalog.map((sport) => {
    const key = sport.name.toLowerCase();
    const persisted = store[key] || {};
    return {
      ...sport,
      ...persisted,
    };
  });

  return NextResponse.json({
    success: true,
    data: mergedCatalog,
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
