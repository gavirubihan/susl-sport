import { NextResponse } from "next/server";

const mockRegistrations = [
  { id: 1, indexNumber: "22CIS0275", name: "Kasun Perera", email: "22cis0275@ms.sab.ac.lk", mobile: "+94 77 123 4567", sport: "Football", registeredDate: "2025-05-18", status: "Active" },
  { id: 2, indexNumber: "23CIS0142", name: "Nethmi Silva", email: "23cis0142@ms.sab.ac.lk", mobile: "+94 71 450 8821", sport: "Basketball", registeredDate: "2025-05-18", status: "Active" },
  { id: 3, indexNumber: "22MGT0089", name: "Ravindu Jayasena", email: "22mgt0089@ms.sab.ac.lk", mobile: "+94 76 882 1034", sport: "Cricket", registeredDate: "2025-05-17", status: "Active" },
  { id: 4, indexNumber: "24COM0211", name: "Sajini Fernando", email: "24com0211@ms.sab.ac.lk", mobile: "+94 75 610 2298", sport: "Badminton", registeredDate: "2025-05-16", status: "Cancelled" },
];

export async function GET() {
  return NextResponse.json({
    success: true,
    data: mockRegistrations,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    return NextResponse.json({
      success: true,
      message: "Registration submitted successfully",
      data: { id: Date.now(), ...body, registeredDate: new Date().toISOString().split("T")[0], status: "Active" },
    });
  } catch {
    return NextResponse.json({ success: false, message: "Invalid payload" }, { status: 400 });
  }
}
