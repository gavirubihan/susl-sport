import { describe, expect, it } from "vitest";
import {
  createSportSchema,
  sportAdminDetailsUpdateSchema,
  sportSlugSchema,
  superAdminSportUpdateSchema,
  toPublicSportDetail,
  toPublicSportListItem,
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
        logoUrl: "https://res.cloudinary.com/demo/image/upload/v1/sports/football/logo/emblem.webp",
        logoPublicId: "sports/football/logo/emblem",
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
    expect(parsed.logoUrl).toBe("");
    expect(parsed.logoPublicId).toBe("");
    expect(parsed.coachName).toBe("");
  });

  it("exposes logoUrl publicly without leaking logoPublicId or coverImagePublicId", () => {
    const raw = {
      name: "Football",
      slug: "football",
      description: "Varsity football club.",
      participationType: "Team Sports",
      venueType: "Outdoor",
      coverImageUrl: "https://res.cloudinary.com/demo/cover.webp",
      coverImagePublicId: "sports/football/cover/abc",
      logoUrl: "https://res.cloudinary.com/demo/logo.webp",
      logoPublicId: "sports/football/logo/xyz",
      coachName: "Coach Silva",
      contactEmail: "football@sab.ac.lk",
      contactPhone: "0452280000",
    };

    const listItem = toPublicSportListItem("football", raw, 12);
    expect(listItem.logoUrl).toBe("https://res.cloudinary.com/demo/logo.webp");
    expect("logoPublicId" in listItem).toBe(false);
    expect("coverImagePublicId" in listItem).toBe(false);

    const detail = toPublicSportDetail("football", raw);
    expect(detail.logoUrl).toBe("https://res.cloudinary.com/demo/logo.webp");
    expect("logoPublicId" in detail).toBe(false);
    expect("coverImagePublicId" in detail).toBe(false);
  });

  it("strips private fields in toPublicTeamMember and exposes publicContactEmail for Captain only", () => {
    const captain = toPublicTeamMember("m1", {
      rosterId: "male",
      fullName: "Kasun Perera",
      position: "Midfielder",
      role: "Captain",
      gender: "Male",
      jerseyNumber: "10",
      publicContactEmail: "captain@sab.ac.lk",
      linkedIndexNo: "22CIS0275",
      addedBy: "admin-uid",
      faculty: "Computing",
      batch: "3rd Year",
      contactNumber: "0771234567",
    });
    expect(captain.rosterId).toBe("male");
    expect(captain.gender).toBe("Male");
    expect(captain.publicContactEmail).toBe("captain@sab.ac.lk");
    expect("linkedIndexNo" in captain).toBe(false);
    expect("addedBy" in captain).toBe(false);

    const legacy = toPublicTeamMember("m2", {
      fullName: "Legacy Player",
      position: "Defender",
      role: "Member",
    });
    expect(legacy.rosterId).toBeNull();
    expect(legacy.gender).toBeNull();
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
