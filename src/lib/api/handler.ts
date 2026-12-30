import { NextRequest, NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { ApiError, Errors } from "./errors";

type RouteCtx<P> = { params: Promise<P> };

export interface RouteOptions {
  status?: number;
  cache?: string;
}

export function route<P = Record<string, string>>(
  fn: (req: NextRequest, params: P) => Promise<unknown>,
  opts: RouteOptions = {}
) {
  return async (req: NextRequest, ctx: RouteCtx<P>) => {
    try {
      const params = ctx?.params !== undefined ? await ctx.params : ({} as P);
      const data = await fn(req, params);
      return NextResponse.json(
        { ok: true, data },
        {
          status: opts.status ?? 200,
          headers: opts.cache ? { "Cache-Control": opts.cache } : undefined,
        }
      );
    } catch (e) {
      const err =
        e instanceof ZodError
          ? Errors.validation(
              Object.fromEntries(e.issues.map((i) => [i.path.join(".") || "body", i.message]))
            )
          : e instanceof ApiError
            ? e
            : null;

      if (!err) {
        console.error(e); // never log OTP codes, passwords, or tokens
        return NextResponse.json(
          { ok: false, error: { code: "INTERNAL", message: "Something went wrong" } },
          { status: 500 }
        );
      }

      const headers = new Headers();
      if (typeof err.extra?.retryAfterSec === "number") {
        headers.set("Retry-After", String(err.extra.retryAfterSec));
      }

      return NextResponse.json(
        {
          ok: false,
          error: {
            code: err.code,
            message: err.message,
            ...(err.fields ? { fields: err.fields } : {}),
            ...(err.extra ?? {}),
          },
        },
        { status: err.status, headers }
      );
    }
  };
}

export async function parseBody<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  const json = await req.json().catch(() => {
    throw Errors.validation({ body: "Invalid JSON" });
  });
  return schema.parse(json);
}
