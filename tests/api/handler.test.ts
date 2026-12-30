import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { z } from "zod";
import { Errors } from "@/lib/api/errors";
import { parseBody, route } from "@/lib/api/handler";

function makeReq(body?: unknown, method = "POST") {
  return new NextRequest("http://localhost:4000/api/test", {
    method,
    headers: body !== undefined ? { "content-type": "application/json" } : undefined,
    body: body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
  });
}

const emptyCtx = { params: Promise.resolve({}) };

describe("lib/api/handler", () => {
  it("wraps successful responses in { ok: true, data }", async () => {
    const handler = route(async () => ({ hello: "world" }));
    const res = await handler(makeReq(undefined, "GET"), emptyCtx);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, data: { hello: "world" } });
  });

  it("applies custom status, Cache-Control header, and awaited params", async () => {
    const handler = route<{ id: string }>(
      async (_req, params) => ({ id: params.id }),
      { status: 201, cache: "public, s-maxage=300" }
    );
    const res = await handler(makeReq(undefined, "GET"), {
      params: Promise.resolve({ id: "football" }),
    });
    expect(res.status).toBe(201);
    expect(res.headers.get("Cache-Control")).toBe("public, s-maxage=300");
    expect(await res.json()).toEqual({ ok: true, data: { id: "football" } });
  });

  it("formats ApiError and sets Retry-After when retryAfterSec is present", async () => {
    const handler = route(async () => {
      throw Errors.tooMany("OTP_LOCKED", 45);
    });
    const res = await handler(makeReq(), emptyCtx);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("45");
    expect(await res.json()).toEqual({
      ok: false,
      error: {
        code: "OTP_LOCKED",
        message: "Too many attempts",
        retryAfterSec: 45,
      },
    });
  });

  it("maps ZodError to 400 VALIDATION_ERROR with field messages", async () => {
    const schema = z.object({
      name: z.string().min(3, "Too short"),
    });
    const handler = route(async (req) => parseBody(req, schema));
    const res = await handler(makeReq({ name: "a" }), emptyCtx);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.error.code).toBe("VALIDATION_ERROR");
    expect(json.error.fields).toEqual({ name: "Too short" });
  });

  it("returns 400 VALIDATION_ERROR on invalid JSON in parseBody", async () => {
    const schema = z.object({ ok: z.boolean() });
    const handler = route(async (req) => parseBody(req, schema));
    const res = await handler(makeReq("{not-json"), emptyCtx);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("VALIDATION_ERROR");
    expect(json.error.fields).toEqual({ body: "Invalid JSON" });
  });

  it("hides unexpected errors behind 500 INTERNAL", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const handler = route(async () => {
      throw new Error("secret db detail");
    });
    const res = await handler(makeReq(), emptyCtx);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      ok: false,
      error: { code: "INTERNAL", message: "Something went wrong" },
    });
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
