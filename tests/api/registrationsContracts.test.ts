import { describe, expect, it } from "vitest";
import {
  cancelRegistrationRequestSchema,
  formatRegistrationsCsv,
  listRegistrationsFilterSchema,
  registerSportRequestSchema,
  toRegistrationRecord,
  updateRegistrationStatusSchema,
} from "@/lib/contracts/registrations";

describe("lib/contracts/registrations", () => {
  it("validates sportId slugs for register and cancel requests", () => {
    expect(registerSportRequestSchema.parse({ sportId: " Football " })).toEqual({
      sportId: "football",
    });
    expect(registerSportRequestSchema.safeParse({ sportId: "bad_slug" }).success).toBe(false);

    expect(
      cancelRegistrationRequestSchema.parse({ sportId: "table-tennis", action: "cancel" })
    ).toEqual({ sportId: "table-tennis", action: "cancel" });
    expect(
      cancelRegistrationRequestSchema.safeParse({ sportId: "football", action: "delete" }).success
    ).toBe(false);
  });

  it("validates status enum and list filter defaults", () => {
    expect(updateRegistrationStatusSchema.parse({ status: "waitlisted" })).toEqual({
      status: "waitlisted",
    });
    expect(updateRegistrationStatusSchema.safeParse({ status: "Active" }).success).toBe(false);

    const parsed = listRegistrationsFilterSchema.parse({});
    expect(parsed.pageSize).toBe(25);
  });

  it("parses gender in toRegistrationRecord without defaulting missing or invalid values", () => {
    expect(
      toRegistrationRecord("22CIS0275_football", {
        indexNo: "22CIS0275",
        sportId: "football",
        gender: "Male",
      }).gender
    ).toBe("Male");

    expect(
      toRegistrationRecord("22CIS0276_football", {
        indexNo: "22CIS0276",
        sportId: "football",
        gender: "Female",
      }).gender
    ).toBe("Female");

    expect(
      toRegistrationRecord("22CIS0277_football", {
        indexNo: "22CIS0277",
        sportId: "football",
      }).gender
    ).toBeNull();

    expect(
      toRegistrationRecord("22CIS0278_football", {
        indexNo: "22CIS0278",
        sportId: "football",
        gender: "Other",
      }).gender
    ).toBeNull();
  });

  it("escapes CSV cells and guards against spreadsheet formula injection", () => {
    const csv = formatRegistrationsCsv([
      {
        regId: "22CIS0275_football",
        indexNo: "22CIS0275",
        sportId: "football",
        studentUid: "u1",
        status: "active",
        fullName: '=HYPERLINK("http://evil")',
        faculty: "Faculty of Computing",
        gender: "Male",
        universityEmail: "22cis0275@ms.sab.ac.lk",
        phone: "771234567",
        registeredAt: "2026-01-10T10:00:00.000Z",
        cancelledAt: null,
      },
      {
        regId: "22CIS0276_football",
        indexNo: "22CIS0276",
        sportId: "football",
        studentUid: "u2",
        status: "cancelled",
        fullName: "Perera, Kasun",
        faculty: null,
        gender: null,
        universityEmail: "22cis0276@ms.sab.ac.lk",
        phone: "770000000",
        registeredAt: "2026-01-11T10:00:00.000Z",
        cancelledAt: "2026-01-12T10:00:00.000Z",
      },
    ]);

    const lines = csv.trim().split("\r\n");
    expect(lines[0]).toBe(
      "Index No,Full Name,Gender,Faculty,University Email,Phone,Sport ID,Status,Registered At,Cancelled At"
    );
    expect(lines[1]).toContain(`"'=HYPERLINK(""http://evil"")",Male,Faculty of Computing`);
    expect(lines[2]).toContain(`"Perera, Kasun",,,22cis0276@ms.sab.ac.lk`);
  });
});
