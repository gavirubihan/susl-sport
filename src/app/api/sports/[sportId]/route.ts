import { NextResponse } from "next/server";
import { sportsCatalog } from "@/data/sports";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const DATA_FILE_PATH = path.join(process.cwd(), "src", "data", "sportDetailsStore.json");

type RouteParams = {
  params: Promise<{ sportId: string }>;
};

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

function savePersistedStore(store: Record<string, Record<string, unknown>>) {
  try {
    const dir = path.dirname(DATA_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(store, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to write sportDetailsStore.json:", err);
  }
}

export async function GET(request: Request, { params }: RouteParams) {
  const { sportId } = await params;
  const normalized = sportId.toLowerCase();
  const baseSport = sportsCatalog.find(
    (s) => s.name.toLowerCase() === normalized || s.name.toLowerCase().replace(/\s+/g, "-") === normalized
  );

  const store = getPersistedStore();
  const persisted = store[normalized];

  if (!baseSport && !persisted) {
    return NextResponse.json({ success: false, message: "Sport not found" }, { status: 404 });
  }

  const merged = {
    ...(baseSport || {}),
    ...(persisted || {}),
  };

  return NextResponse.json({ success: true, data: merged });
}

export async function PUT(request: Request, { params }: RouteParams) {
  const { sportId } = await params;
  const normalized = sportId.toLowerCase();
  const body = await request.json();

  const store = getPersistedStore();
  const existing = store[normalized] || {};
  const updated = {
    ...existing,
    ...body,
    updatedAt: new Date().toISOString(),
  };

  store[normalized] = updated;
  savePersistedStore(store);

  return NextResponse.json({
    success: true,
    message: `Sport ${sportId} updated successfully`,
    data: updated,
  });
}

export async function DELETE(request: Request, { params }: RouteParams) {
  const { sportId } = await params;
  const normalized = sportId.toLowerCase();
  const store = getPersistedStore();
  delete store[normalized];
  savePersistedStore(store);

  return NextResponse.json({
    success: true,
    message: `Sport ${sportId} deleted successfully`,
  });
}
