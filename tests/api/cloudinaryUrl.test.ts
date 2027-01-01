import { describe, expect, it } from "vitest";
import {
  isNextImageOptimizedHost,
  optimizeCloudinaryUrl,
} from "@/lib/utils/cloudinaryUrl";

describe("lib/utils/cloudinaryUrl", () => {
  it("injects responsive f_auto,q_auto transforms into untransformed Cloudinary URLs", () => {
    const raw =
      "https://res.cloudinary.com/demo/image/upload/v1700000000/susl/football.webp";
    expect(optimizeCloudinaryUrl(raw, { width: 640, height: 360, crop: "fill" })).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_fill,w_640,h_360/v1700000000/susl/football.webp"
    );
  });

  it("does not double-transform URLs that already contain Cloudinary transform tokens", () => {
    const already =
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_400/v1700000000/susl/football.webp";
    expect(optimizeCloudinaryUrl(already, { width: 800 })).toBe(already);
  });

  it("leaves non-Cloudinary, relative, and blob URLs untouched", () => {
    const unsplash = "https://images.unsplash.com/photo-123?auto=format&w=800";
    expect(optimizeCloudinaryUrl(unsplash, { width: 400 })).toBe(unsplash);
    expect(optimizeCloudinaryUrl("/images/hero.webp", { width: 400 })).toBe(
      "/images/hero.webp"
    );
    expect(optimizeCloudinaryUrl("blob:http://localhost:4000/abc", { width: 400 })).toBe(
      "blob:http://localhost:4000/abc"
    );
    expect(optimizeCloudinaryUrl("")).toBe("");
  });

  it("detects hosts eligible for next/image optimization", () => {
    expect(isNextImageOptimizedHost("/logo.png")).toBe(true);
    expect(isNextImageOptimizedHost("https://res.cloudinary.com/demo/image/upload/a.webp")).toBe(true);
    expect(isNextImageOptimizedHost("https://images.unsplash.com/photo-1")).toBe(true);
    expect(isNextImageOptimizedHost("https://lh3.googleusercontent.com/a/avatar")).toBe(true);
    expect(isNextImageOptimizedHost("blob:http://localhost:4000/123")).toBe(false);
    expect(isNextImageOptimizedHost("data:image/png;base64,abc")).toBe(false);
    expect(isNextImageOptimizedHost("https://example.com/photo.jpg")).toBe(false);
    expect(isNextImageOptimizedHost(null)).toBe(false);
  });
});
