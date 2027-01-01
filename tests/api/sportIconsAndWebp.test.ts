import { describe, expect, it } from "vitest";
import {
  resolveSportIconKey,
  SPORT_ICON_KEYS,
} from "@/components/icons/SportsIconLibrary";
import { toWebpFileName } from "@/lib/utils/imageToWebp";

describe("Common Sports Icon Library", () => {
  it("maps every seeded and common university sport to its own accurate icon", () => {
    const cases: Array<[string, string]> = [
      ["football", "football"],
      ["soccer", "football"],
      ["rugby", "rugby"],
      ["basketball", "basketball"],
      ["netball", "netball"],
      ["volleyball", "volleyball"],
      ["cricket", "cricket"],
      ["elle", "elle"],
      ["badminton", "badminton"],
      ["tennis", "tennis"],
      ["table-tennis", "table-tennis"],
      ["squash", "squash"],
      ["swimming", "swimming"],
      ["athletics", "athletics"],
      ["hockey", "hockey"],
      ["chess", "chess"],
      ["carrom", "carrom"],
      ["karate", "karate"],
      ["taekwondo", "karate"],
      ["boxing", "boxing"],
      ["wrestling", "wrestling"],
      ["weightlifting", "weightlifting"],
      ["cycling", "cycling"],
      ["rowing", "rowing"],
      ["archery", "archery"],
      ["baseball", "baseball"],
      ["softball", "baseball"],
      ["handball", "handball"],
    ];

    for (const [input, expected] of cases) {
      expect(resolveSportIconKey(input)).toBe(expected);
      expect(SPORT_ICON_KEYS).toContain(expected);
    }

    // Regression checks for previously inaccurate icon mappings
    expect(resolveSportIconKey("rugby")).not.toBe(resolveSportIconKey("football"));
    expect(resolveSportIconKey("tennis")).not.toBe(resolveSportIconKey("badminton"));
    expect(resolveSportIconKey("netball")).not.toBe(resolveSportIconKey("basketball"));
    expect(resolveSportIconKey("karate")).not.toBe(resolveSportIconKey("athletics"));
  });

  it("handles aliases, multi-word names, and unknown sports gracefully", () => {
    expect(resolveSportIconKey("Men's Football")).toBe("football");
    expect(resolveSportIconKey("Women's Cricket")).toBe("cricket");
    expect(resolveSportIconKey("Table Tennis Singles")).toBe("table-tennis");
    expect(resolveSportIconKey("Lawn Tennis")).toBe("tennis");
    expect(resolveSportIconKey("Ping Pong")).toBe("table-tennis");
    expect(resolveSportIconKey("Track and Field")).toBe("athletics");
    expect(resolveSportIconKey("Field Hockey")).toBe("hockey");
    expect(resolveSportIconKey("Beach Volleyball")).toBe("volleyball");
    expect(resolveSportIconKey("Unknown Future Sport")).toBe("default");
    expect(resolveSportIconKey("")).toBe("default");
  });
});

describe("Image WebP filename conversion", () => {
  it("normalizes image filenames to .webp", () => {
    expect(toWebpFileName("team-logo.png")).toBe("team-logo.webp");
    expect(toWebpFileName("cover.JPG")).toBe("cover.webp");
    expect(toWebpFileName("poster.jpeg")).toBe("poster.webp");
    expect(toWebpFileName("avatar.webp")).toBe("avatar.webp");
    expect(toWebpFileName("banner")).toBe("banner.webp");
    expect(toWebpFileName("   ")).toBe("image.webp");
  });
});
