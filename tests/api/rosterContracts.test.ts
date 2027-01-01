import { describe, expect, it } from "vitest";
import {
  rosterMemberInputSchema,
  rosterMemberUpdateSchema,
  saveSeasonSnapshotSchema,
  toHistoryDocId,
  toPublicHistoricalTeamRecord,
  toYearSlug,
} from "@/lib/contracts/roster";

describe("lib/contracts/roster", () => {
  it("normalizes season year slugs and composite doc IDs", () => {
    expect(toYearSlug("2024/2025")).toBe("2024-2025");
    expect(toHistoryDocId("football", "2024/2025")).toBe("football_2024-2025");
    expect(saveSeasonSnapshotSchema.safeParse({ sportId: "football", year: "2024/2025" }).success).toBe(true);
    expect(saveSeasonSnapshotSchema.safeParse({ sportId: "football", year: "2024" }).success).toBe(false);
  });

  it("validates roster member input and update schemas", () => {
    const parsed = rosterMemberInputSchema.parse({
      fullName: "Kasun Perera",
      position: "Forward",
      role: "Captain",
      linkedIndexNo: "22cis0275",
      contactNumber: "0771234567",
    });
    expect(parsed.linkedIndexNo).toBe("22CIS0275");
    expect(parsed.status).toBe("active");

    expect(rosterMemberInputSchema.safeParse({ fullName: "X", position: "GK", role: "Owner", linkedIndexNo: "22CIS0275" }).success).toBe(false);
    expect(rosterMemberInputSchema.safeParse({ fullName: "Kasun Perera", position: "Forward", role: "Member" }).success).toBe(false);
    expect(rosterMemberInputSchema.safeParse({ fullName: "Kasun Perera", position: "Forward", role: "Member", linkedIndexNo: "" }).success).toBe(false);
    expect(rosterMemberInputSchema.safeParse({ fullName: "Kasun Perera", position: "Forward", role: "Member", linkedIndexNo: "INVALID" }).success).toBe(false);
    expect(rosterMemberUpdateSchema.safeParse({ position: "Midfielder" }).success).toBe(true);
    expect(rosterMemberUpdateSchema.safeParse({ addedBy: "forged" }).success).toBe(false);
  });

  it("strips private fields in toPublicHistoricalTeamRecord", () => {
    const pub = toPublicHistoricalTeamRecord("football_2024-2025", {
      id: "football_2024-2025",
      sportId: "football",
      sport: "Football",
      year: "2024/2025",
      savedBy: "admin-uid",
      memberCount: 1,
      members: [
        {
          id: 1,
          name: "Kasun Perera",
          studentId: "22CIS0275",
          position: "Midfielder",
          category: "Captain",
          jerseyNumber: "10",
          faculty: "Computing",
          batch: "3rd Year",
          contactNumber: "0771234567",
        },
      ],
    });

    expect(pub).toEqual({
      id: "football_2024-2025",
      sport: "Football",
      year: "2024/2025",
      memberCount: 1,
      members: [
        {
          name: "Kasun Perera",
          position: "Midfielder",
          category: "Captain",
          jerseyNumber: "10",
        },
      ],
    });
    expect("savedBy" in pub).toBe(false);
    expect("studentId" in pub.members[0]).toBe(false);
    expect("faculty" in pub.members[0]).toBe(false);
    expect("batch" in pub.members[0]).toBe(false);
    expect("contactNumber" in pub.members[0]).toBe(false);
  });
});
