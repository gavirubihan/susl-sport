import { NextResponse } from "next/server";
import { initialHistoricalTeams } from "@/data/teamHistory";
import { saveTeamHistorySnapshot, getTeamHistoryFromFirestore } from "@/lib/firebase/firestore";
import type { HistoricalTeamRecord, PublicHistoricalTeamRecord } from "@/types/roster";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const DATA_FILE_PATH = path.join(process.cwd(), "src", "data", "teamHistoryStore.json");

/**
 * Load all historical teams from storage (file or initial seed)
 */
function loadPersistedHistory(): HistoricalTeamRecord[] {
  try {
    if (fs.existsSync(DATA_FILE_PATH)) {
      const content = fs.readFileSync(DATA_FILE_PATH, "utf-8");
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn("Failed to read teamHistoryStore.json, using defaults:", err);
  }
  return [...initialHistoricalTeams];
}

/**
 * Save historical teams to local file store
 */
function savePersistedHistory(data: HistoricalTeamRecord[]) {
  try {
    const dir = path.dirname(DATA_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to write teamHistoryStore.json:", err);
  }
}

/**
 * Helper to sanitize record for public view (strip private contact numbers)
 */
function sanitizeForPublic(record: HistoricalTeamRecord): PublicHistoricalTeamRecord {
  return {
    id: record.id,
    sport: record.sport,
    year: record.year,
    createdAt: record.createdAt,
    memberCount: record.memberCount,
    members: record.members.map((m) => ({
      id: m.id,
      name: m.name,
      position: m.position,
      faculty: m.faculty,
      batch: m.batch,
      studentId: m.studentId,
    })),
  };
}

/**
 * GET /api/team-history
 * Query params:
 *   - sport: string (e.g. "Football")
 *   - year: string (e.g. "2024/2025")
 *   - public: "true" | "false" (if true, strips private contact numbers)
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sport = searchParams.get("sport");
    const year = searchParams.get("year");
    const isPublic = searchParams.get("public") === "true";

    // 1. Load persisted data
    let records = loadPersistedHistory();

    // 2. Try Firestore if available to sync any remote records
    if (sport) {
      try {
        const firestoreRecords = (await getTeamHistoryFromFirestore(sport)) as HistoricalTeamRecord[] | null;
        if (firestoreRecords && firestoreRecords.length > 0) {
          const existingIds = new Set(records.map((r) => r.id));
          for (const fr of firestoreRecords) {
            if (!existingIds.has(fr.id)) {
              records.push(fr);
            }
          }
        }
      } catch {
        // Fallback silently to local records
      }
    }

    // 3. Filter by sport if provided
    if (sport) {
      const normalizedSport = sport.trim().toLowerCase();
      records = records.filter(
        (r) => r.sport.trim().toLowerCase() === normalizedSport
      );
    }

    // 4. Filter by year if provided
    if (year) {
      const normalizedYear = year.trim();
      records = records.filter((r) => r.year.trim() === normalizedYear);
    }

    // 5. Sort newest year first
    records.sort((a, b) => b.year.localeCompare(a.year, undefined, { numeric: true }));

    // 6. Return sanitized public records or full records for admin
    if (isPublic) {
      const publicRecords = records.map(sanitizeForPublic);
      return NextResponse.json({ success: true, data: publicRecords });
    }

    return NextResponse.json({ success: true, data: records });
  } catch (err) {
    console.error("GET /api/team-history error:", err);
    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/team-history
 * Save a new historical team snapshot.
 * Protected & Immutable: Rejects duplicate sport + year.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sport, year, members, savedBy } = body;

    // Validation
    if (!sport || typeof sport !== "string" || !sport.trim()) {
      return NextResponse.json(
        { success: false, message: "Sport name is required." },
        { status: 400 }
      );
    }

    if (!year || typeof year !== "string" || !year.trim()) {
      return NextResponse.json(
        { success: false, message: "Academic year or season is required." },
        { status: 400 }
      );
    }

    const trimmedYear = year.trim();
    // Validate academic year pattern e.g. "2024/2025" or "2024-2025"
    const yearRegex = /^\d{4}[\/\-]\d{4}$/;
    if (!yearRegex.test(trimmedYear)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid year format. Please use format YYYY/YYYY (e.g., 2024/2025).",
        },
        { status: 400 }
      );
    }

    if (!Array.isArray(members) || members.length === 0) {
      return NextResponse.json(
        { success: false, message: "Team roster cannot be empty when saving history." },
        { status: 400 }
      );
    }

    const cleanSport = sport.trim();
    const docId = `${cleanSport.toLowerCase().replace(/\s+/g, "-")}_${trimmedYear.replace(/[\/\s]/g, "-")}`;

    // Check duplicate in local store
    const existingRecords = loadPersistedHistory();
    const isDuplicate = existingRecords.some(
      (r) =>
        r.sport.toLowerCase() === cleanSport.toLowerCase() &&
        r.year.toLowerCase() === trimmedYear.toLowerCase()
    );

    if (isDuplicate) {
      return NextResponse.json(
        {
          success: false,
          message: `A historical team record already exists for ${cleanSport} season ${trimmedYear}. Historical records are immutable and cannot be overwritten.`,
        },
        { status: 409 }
      );
    }

    // Create immutable snapshot (deep clone members)
    const snapshotRecord: HistoricalTeamRecord = {
      id: docId,
      sport: cleanSport,
      year: trimmedYear,
      createdAt: new Date().toISOString(),
      savedBy: savedBy || "Sports Administrator",
      memberCount: members.length,
      members: members.map((m: any, index: number) => ({
        id: m.id || index + 1,
        name: m.name || "",
        studentId: m.studentId || "",
        position: m.position || "",
        faculty: m.faculty || "",
        batch: m.batch || "",
        contactNumber: m.contactNumber || "",
      })),
    };

    // Save to Firestore
    await saveTeamHistorySnapshot(snapshotRecord);

    // Persist locally
    existingRecords.push(snapshotRecord);
    savePersistedHistory(existingRecords);

    return NextResponse.json(
      {
        success: true,
        message: `Historical snapshot for ${cleanSport} season ${trimmedYear} saved successfully.`,
        data: snapshotRecord,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/team-history error:", err);
    return NextResponse.json(
      { success: false, message: "Failed to save team history." },
      { status: 500 }
    );
  }
}

/**
 * Protect historical records from modification
 */
export async function PUT() {
  return NextResponse.json(
    {
      success: false,
      message: "Historical records are immutable and cannot be updated.",
    },
    { status: 405 }
  );
}

export async function PATCH() {
  return NextResponse.json(
    {
      success: false,
      message: "Historical records are immutable and cannot be modified.",
    },
    { status: 405 }
  );
}

export async function DELETE() {
  return NextResponse.json(
    {
      success: false,
      message: "Historical records are immutable and cannot be deleted.",
    },
    { status: 405 }
  );
}
