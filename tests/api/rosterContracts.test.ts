import { describe, expect, it } from "vitest";
import {
  rosterMemberInputSchema,
  rosterMemberUpdateSchema,
  saveSeasonSnapshotSchema,
  toHistoryDocId,
  toPublicHistoricalTeamRecord,
  toRosterMemberRecord,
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
      gender: "Male",
      linkedIndexNo: "22cis0275",
      contactNumber: "0771234567",
    });
    expect(parsed.linkedIndexNo).toBe("22CIS0275");
    expect(parsed.status).toBe("active");
    expect(parsed.gender).toBe("Male");

    expect(rosterMemberInputSchema.safeParse({ fullName: "X", position: "GK", role: "Owner", gender: "Male", linkedIndexNo: "22CIS0275" }).success).toBe(false);
    expect(rosterMemberInputSchema.safeParse({ fullName: "Kasun Perera", position: "Forward", role: "Member", gender: "Male" }).success).toBe(false);
    expect(rosterMemberInputSchema.safeParse({ fullName: "Kasun Perera", position: "Forward", role: "Member", linkedIndexNo: "22CIS0275" }).success).toBe(false);
    expect(rosterMemberInputSchema.safeParse({ fullName: "Kasun Perera", position: "Forward", role: "Member", gender: "Other", linkedIndexNo: "22CIS0275" }).success).toBe(false);
    expect(rosterMemberInputSchema.safeParse({ fullName: "Kasun Perera", position: "Forward", role: "Member", gender: "Male", linkedIndexNo: "" }).success).toBe(false);
    expect(rosterMemberInputSchema.safeParse({ fullName: "Kasun Perera", position: "Forward", role: "Member", gender: "Male", linkedIndexNo: "INVALID" }).success).toBe(false);
    expect(rosterMemberUpdateSchema.safeParse({ position: "Midfielder" }).success).toBe(true);
    expect(rosterMemberUpdateSchema.safeParse({ gender: "Female" }).success).toBe(true);
    expect(rosterMemberUpdateSchema.safeParse({ gender: "Other" }).success).toBe(false);
    expect(rosterMemberUpdateSchema.safeParse({ addedBy: "forged" }).success).toBe(false);
  });

  it("maps legacy roster members without gender to null in toRosterMemberRecord", () => {
    const legacy = toRosterMemberRecord("m1", {
      fullName: "Legacy Player",
      position: "Defender",
      role: "Member",
      status: "active",
      addedBy: "admin-1",
    });
    expect(legacy.gender).toBeNull();

    const invalid = toRosterMemberRecord("m2", {
      fullName: "Invalid Gender Player",
      position: "Defender",
      gender: "Unknown",
    });
    expect(invalid.gender).toBeNull();

    const valid = toRosterMemberRecord("m3", {
      fullName: "Nethmi Silva",
      position: "Guard",
      gender: "Female",
    });
    expect(valid.gender).toBe("Female");
  });

  it("strips private fields in toPublicHistoricalTeamRecord", () => {
    const pub = toPublicHistoricalTeamRecord("football_2024-2025", {
      id: "football_2024-2025",
      sportId: "football",
      sport: "Football",
      year: "2024/2025",
      savedBy: "admin-uid",
      memberCount: 2,
      members: [
        {
          id: 1,
          name: "Kasun Perera",
          studentId: "22CIS0275",
          position: "Midfielder",
          category: "Captain",
          jerseyNumber: "10",
          gender: "Male",
          faculty: "Computing",
          batch: "3rd Year",
          contactNumber: "0771234567",
        },
        {
          id: 2,
          name: "Legacy Player",
          studentId: "21CIS0001",
          position: "Defender",
          category: "Member",
          jerseyNumber: "4",
          faculty: "Computing",
          batch: "4th Year",
          contactNumber: "0770000000",
        },
      ],
    });

    expect(pub).toEqual({
      id: "football_2024-2025",
      sport: "Football",
      year: "2024/2025",
      memberCount: 2,
      members: [
        {
          name: "Kasun Perera",
          position: "Midfielder",
          category: "Captain",
          jerseyNumber: "10",
          gender: "Male",
        },
        {
          name: "Legacy Player",
          position: "Defender",
          category: "Member",
          jerseyNumber: "4",
          gender: null,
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
