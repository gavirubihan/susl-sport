import { describe, expect, it } from "vitest";
import {
  rosterInputSchema,
  rosterMemberInputSchema,
  rosterMemberUpdateSchema,
  rosterSlugSchema,
  rosterUpdateSchema,
  saveSeasonSnapshotSchema,
  slugifyRosterName,
  toHistoryDocId,
  toPublicHistoricalTeamRecord,
  toPublicRosterRecord,
  toRosterMemberRecord,
  toRosterRecord,
  toYearSlug,
} from "@/lib/contracts/roster";

describe("lib/contracts/roster", () => {
  it("validates roster slugs, slugification, and roster CRUD schemas", () => {
    expect(slugifyRosterName("Men's Team A")).toBe("mens-team-a");
    expect(slugifyRosterName("Women’s Varsity Squad")).toBe("womens-varsity-squad");
    expect(slugifyRosterName("   !!!  ")).toBe("squad");

    expect(rosterSlugSchema.parse("Male-A")).toBe("male-a");
    expect(rosterSlugSchema.safeParse("male_a").success).toBe(false);
    expect(rosterSlugSchema.safeParse("-male").success).toBe(false);

    const parsed = rosterInputSchema.parse({
      id: "male-a",
      name: "Men's Team A",
      gender: "Male",
      displayOrder: 1,
    });
    expect(parsed.status).toBe("active");
    expect(parsed.description).toBeNull();

    expect(rosterUpdateSchema.safeParse({ name: "Varsity Men" }).success).toBe(true);
    expect(rosterUpdateSchema.safeParse({ id: "renamed" }).success).toBe(false);
    expect(rosterUpdateSchema.safeParse({ createdBy: "forged" }).success).toBe(false);

    const full = toRosterRecord("mixed", {
      id: "mixed",
      name: "Mixed Doubles",
      gender: "Mixed",
      description: "Open doubles squad",
      displayOrder: 3,
      status: "active",
      createdBy: "admin-1",
    });
    expect(full.createdBy).toBe("admin-1");

    const pub = toPublicRosterRecord("mixed", {
      id: "mixed",
      name: "Mixed Doubles",
      gender: "Mixed",
      description: "Open doubles squad",
      displayOrder: 3,
      status: "active",
      createdBy: "admin-1",
    });
    expect(pub).toEqual({
      id: "mixed",
      name: "Mixed Doubles",
      gender: "Mixed",
      description: "Open doubles squad",
      displayOrder: 3,
    });
    expect("createdBy" in pub).toBe(false);
    expect("status" in pub).toBe(false);
  });

  it("normalizes season year slugs and composite doc IDs with optional rosterId", () => {
    expect(toYearSlug("2024/2025")).toBe("2024-2025");
    expect(toHistoryDocId("football", "2024/2025")).toBe("football_2024-2025");
    expect(toHistoryDocId("football", "2025/2026", "male-a")).toBe("football_2025-2026_male-a");
    expect(
      saveSeasonSnapshotSchema.safeParse({
        sportId: "football",
        year: "2025/2026",
        rosterId: "male",
      }).success
    ).toBe(true);
    expect(
      saveSeasonSnapshotSchema.safeParse({ sportId: "football", year: "2024/2025" }).success
    ).toBe(false);
    expect(
      saveSeasonSnapshotSchema.safeParse({
        sportId: "football",
        year: "2024",
        rosterId: "male",
      }).success
    ).toBe(false);
  });

  it("validates roster member input and update schemas including rosterId", () => {
    const parsed = rosterMemberInputSchema.parse({
      rosterId: "male",
      fullName: "Kasun Perera",
      position: "Forward",
      role: "Captain",
      gender: "Male",
      linkedIndexNo: "22cis0275",
      contactNumber: "0771234567",
    });
    expect(parsed.rosterId).toBe("male");
    expect(parsed.linkedIndexNo).toBe("22CIS0275");
    expect(parsed.status).toBe("active");
    expect(parsed.gender).toBe("Male");

    // Missing rosterId rejected
    expect(
      rosterMemberInputSchema.safeParse({
        fullName: "Kasun Perera",
        position: "Forward",
        role: "Member",
        gender: "Male",
        linkedIndexNo: "22CIS0275",
      }).success
    ).toBe(false);
    expect(
      rosterMemberInputSchema.safeParse({
        rosterId: "male",
        fullName: "X",
        position: "GK",
        role: "Owner",
        gender: "Male",
        linkedIndexNo: "22CIS0275",
      }).success
    ).toBe(false);
    expect(
      rosterMemberInputSchema.safeParse({
        rosterId: "male",
        fullName: "Kasun Perera",
        position: "Forward",
        role: "Member",
        gender: "Other",
        linkedIndexNo: "22CIS0275",
      }).success
    ).toBe(false);
    expect(rosterMemberUpdateSchema.safeParse({ rosterId: "male-a" }).success).toBe(true);
    expect(rosterMemberUpdateSchema.safeParse({ position: "Midfielder" }).success).toBe(true);
    expect(rosterMemberUpdateSchema.parse({ position: null }).position).toBe("");
    expect(rosterMemberUpdateSchema.parse({ position: "" }).position).toBe("");
    expect(rosterMemberUpdateSchema.safeParse({ gender: "Female" }).success).toBe(true);
    expect(rosterMemberUpdateSchema.safeParse({ gender: "Other" }).success).toBe(false);
    expect(rosterMemberUpdateSchema.safeParse({ addedBy: "forged" }).success).toBe(false);

    // Optional position accepts omitted, empty, null, core presets, and custom values
    expect(
      rosterMemberInputSchema.parse({
        rosterId: "male",
        fullName: "Kasun Perera",
        role: "Member",
        gender: "Male",
        linkedIndexNo: "22CIS0275",
      }).position
    ).toBe("");
    expect(
      rosterMemberInputSchema.parse({
        rosterId: "male",
        fullName: "Kasun Perera",
        position: "",
        role: "Member",
        gender: "Male",
        linkedIndexNo: "22CIS0275",
      }).position
    ).toBe("");
    expect(
      rosterMemberInputSchema.parse({
        rosterId: "male",
        fullName: "Kasun Perera",
        position: null,
        role: "Member",
        gender: "Male",
        linkedIndexNo: "22CIS0275",
      }).position
    ).toBe("");
    for (const pos of ["Captain", "Vice Captain", "Member", "Striker"]) {
      expect(
        rosterMemberInputSchema.parse({
          rosterId: "male",
          fullName: "Kasun Perera",
          position: pos,
          role: "Member",
          gender: "Male",
          linkedIndexNo: "22CIS0275",
        }).position
      ).toBe(pos);
    }

    // Flexible faculty index number formats supported on roster links
    expect(
      rosterMemberInputSchema.parse({
        rosterId: "male",
        fullName: "Kasun Perera",
        role: "Member",
        gender: "Male",
        linkedIndexNo: "20/AG/1045",
      }).linkedIndexNo
    ).toBe("20-AG-1045");
    expect(
      rosterMemberInputSchema.parse({
        rosterId: "male",
        fullName: "Kasun Perera",
        role: "Member",
        gender: "Male",
        linkedIndexNo: "EP22045",
      }).linkedIndexNo
    ).toBe("EP22045");
    expect(
      rosterMemberInputSchema.safeParse({
        rosterId: "male",
        fullName: "Kasun Perera",
        role: "Member",
        gender: "Male",
        linkedIndexNo: "22_BAD",
      }).success
    ).toBe(false);
    expect(
      rosterMemberInputSchema.safeParse({
        rosterId: "male",
        fullName: "Kasun Perera",
        role: "Member",
        gender: "Male",
        linkedIndexNo: "",
      }).success
    ).toBe(false);
  });

  it("maps legacy roster members without gender/rosterId to null in toRosterMemberRecord", () => {
    const legacy = toRosterMemberRecord("m1", {
      fullName: "Legacy Player",
      position: "Defender",
      role: "Member",
      status: "active",
      addedBy: "admin-1",
    });
    expect(legacy.gender).toBeNull();
    expect(legacy.rosterId).toBeNull();

    const valid = toRosterMemberRecord("m3", {
      rosterId: "female",
      fullName: "Nethmi Silva",
      position: "Guard",
      gender: "Female",
    });
    expect(valid.gender).toBe("Female");
    expect(valid.rosterId).toBe("female");
  });

  it("strips private fields and keeps roster metadata in toPublicHistoricalTeamRecord", () => {
    const pub = toPublicHistoricalTeamRecord("football_2025-2026_male", {
      id: "football_2025-2026_male",
      sportId: "football",
      sport: "Football",
      year: "2025/2026",
      rosterId: "male",
      rosterName: "Men's Team",
      gender: "Male",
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
      id: "football_2025-2026_male",
      sport: "Football",
      year: "2025/2026",
      rosterId: "male",
      rosterName: "Men's Team",
      gender: "Male",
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
