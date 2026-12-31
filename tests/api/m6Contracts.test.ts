import { describe, expect, it } from "vitest";
import {
  activityLogInputSchema,
  assignAdminRequestSchema,
} from "@/lib/contracts/assignments";
import {
  eventInputSchema,
  eventUpdateSchema,
  listEventsQuerySchema,
  practiceSessionInputSchema,
  timeToMinutes,
  toPublicEventFeedItem,
} from "@/lib/contracts/events";

describe("M6 contracts (assignments, timetable, events, activity)", () => {
  it("normalizes assignAdminRequestSchema and validates activityLogInputSchema", () => {
    expect(
      assignAdminRequestSchema.parse({ indexNo: " 22cis0275 ", sportId: " Football " })
    ).toEqual({
      indexNo: "22CIS0275",
      sportId: "football",
    });

    expect(
      activityLogInputSchema.parse({
        action: "roster.update",
        sportId: "football",
        targetId: "m1",
      })
    ).toMatchObject({
      action: "roster.update",
      sportId: "football",
      targetId: "m1",
    });
  });

  it("validates practice session weekday, 24h HH:MM, and end > start", () => {
    expect(timeToMinutes("16:30")).toBe(990);
    expect(
      practiceSessionInputSchema.safeParse({
        day: "Monday",
        startTime: "16:00",
        endTime: "18:00",
        sessionType: "Training",
        location: "Main Ground",
      }).success
    ).toBe(true);
    expect(
      practiceSessionInputSchema.safeParse({
        day: "Monday",
        startTime: "18:00",
        endTime: "16:00",
        sessionType: "Training",
        location: "Main Ground",
      }).success
    ).toBe(false);
    expect(
      practiceSessionInputSchema.safeParse({
        day: "Funday",
        startTime: "16:00",
        endTime: "18:00",
        location: "Main Ground",
      }).success
    ).toBe(false);
  });

  it("validates events, rejects immutable fields on update, and strips internal keys publicly", () => {
    expect(
      eventInputSchema.safeParse({
        title: "Varsity Match",
        type: "Match",
        date: "2027-01-15T10:00:00.000Z",
        time: "15:30",
        location: "Main Ground",
      }).success
    ).toBe(true);

    expect(eventUpdateSchema.safeParse({ sportId: "other" }).success).toBe(false);
    expect(eventUpdateSchema.safeParse({ createdBy: "forged" }).success).toBe(false);

    expect(listEventsQuerySchema.parse({})).toEqual({
      scope: "upcoming",
      limit: 6,
    });

    const pub = toPublicEventFeedItem("e1", {
      sportId: "football",
      sportName: "Football",
      title: "Match",
      type: "Match",
      date: "2027-01-15T10:00:00.000Z",
      time: "15:30",
      location: "Ground",
      description: "League match",
      status: "Scheduled",
      isPosted: true,
      postImage: null,
      createdBy: "secret-uid",
      postedAt: "2027-01-01T00:00:00.000Z",
    });
    expect("createdBy" in pub).toBe(false);
    expect("postedAt" in pub).toBe(false);
  });
});
