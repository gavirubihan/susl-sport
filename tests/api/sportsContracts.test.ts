import { describe, expect, it } from "vitest";
import {
  createSportSchema,
  sportAdminDetailsUpdateSchema,
  sportSlugSchema,
  superAdminSportUpdateSchema,
  toPublicTeamMember,
} from "@/lib/contracts/sports";

describe("lib/contracts/sports", () => {
  it("validates sport slugs (lowercase, digits, hyphens only — no underscores)", () => {
    expect(sportSlugSchema.parse(" Table-Tennis ")).toBe("table-tennis");
    expect(sportSlugSchema.safeParse("table_tennis").success).toBe(false);
    expect(sportSlugSchema.safeParse("-football").success).toBe(false);
    expect(sportSlugSchema.safeParse("football-").success).toBe(false);
  });

  it("enforces Sport Admin vs Super Admin update allowlists", () => {
    expect(
      sportAdminDetailsUpdateSchema.safeParse({
        coachName: "Coach Silva",
        contactEmail: "coach@sab.ac.lk",
      }).success
    ).toBe(true);
    expect(sportAdminDetailsUpdateSchema.safeParse({ name: "Renamed" }).success).toBe(false);
    expect(sportAdminDetailsUpdateSchema.safeParse({ status: "inactive" }).success).toBe(false);
    expect(
      sportAdminDetailsUpdateSchema.safeParse({ participationType: "Individual" }).success
    ).toBe(false);

    expect(
      superAdminSportUpdateSchema.safeParse({ name: "Varsity Football", status: "inactive" })
        .success
    ).toBe(true);
    expect(superAdminSportUpdateSchema.safeParse({ slug: "new-slug" }).success).toBe(false);
    expect(superAdminSportUpdateSchema.safeParse({ createdBy: "uid-x" }).success).toBe(false);
  });

  it("applies defaults in createSportSchema", () => {
    const parsed = createSportSchema.parse({
      name: "Football",
      slug: "football",
      participationType: "Team Sports",
      venueType: "Outdoor",
      description: "University varsity football program.",
    });
    expect(parsed.status).toBe("active");
    expect(parsed.coverImageUrl).toBe("");
    expect(parsed.coachName).toBe("");
  });

  it("strips private fields in toPublicTeamMember and exposes publicContactEmail for Captain only", () => {
    const captain = toPublicTeamMember("m1", {
      fullName: "Kasun Perera",
      position: "Midfielder",
      role: "Captain",
      jerseyNumber: "10",
      publicContactEmail: "captain@sab.ac.lk",
      linkedIndexNo: "22CIS0275",
      addedBy: "admin-uid",
      faculty: "Computing",
      batch: "3rd Year",
      contactNumber: "0771234567",
    });
    expect(captain.publicContactEmail).toBe("captain@sab.ac.lk");
    expect("linkedIndexNo" in captain).toBe(false);
    expect("addedBy" in captain).toBe(false);
    expect("faculty" in captain).toBe(false);
    expect("batch" in captain).toBe(false);
    expect("contactNumber" in captain).toBe(false);

    const member = toPublicTeamMember("m2", {
      fullName: "Amal Silva",
      position: "Defender",
      role: "Member",
      publicContactEmail: "should-not-leak@sab.ac.lk",
      linkedIndexNo: "22CIS0099",
    });
    expect("publicContactEmail" in member).toBe(false);
    expect("linkedIndexNo" in member).toBe(false);
  });
});
