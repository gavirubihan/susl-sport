import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const { email } = await request.json();
    return NextResponse.json({
      success: true,
      message: `OTP sent to ${email}`,
    });
  } catch {
    return NextResponse.json({ success: false, message: "Invalid email" }, { status: 400 });
  }
}
