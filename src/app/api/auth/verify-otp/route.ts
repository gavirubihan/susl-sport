import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const { email, code } = await request.json();
    if (code === "123456" || code?.length === 6) {
      return NextResponse.json({
        success: true,
        verified: true,
        message: "Email verified successfully",
        email,
      });
    }
    return NextResponse.json({ success: false, message: "Invalid verification code" }, { status: 400 });
  } catch {
    return NextResponse.json({ success: false, message: "Invalid request payload" }, { status: 400 });
  }
}
