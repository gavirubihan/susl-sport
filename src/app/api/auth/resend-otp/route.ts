import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const { email } = await request.json();
    return NextResponse.json({
      success: true,
      message: `New verification code resent to ${email}`,
    });
  } catch {
    return NextResponse.json({ success: false, message: "Failed to resend code" }, { status: 400 });
  }
}
