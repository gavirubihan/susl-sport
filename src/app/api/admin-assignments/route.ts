import { NextResponse } from "next/server";

const mockAssignments = [
  { id: 1, name: "Kasun Perera", email: "22cis0275@ms.sab.ac.lk", sport: "Football", assignedDate: "15 Jan 2025", status: "Active" },
  { id: 2, name: "Shanika Silva", email: "shanika.s@staff.sab.ac.lk", sport: "Basketball", assignedDate: "10 Feb 2025", status: "Active" },
  { id: 3, name: "Dinesh Jayawardena", email: "dinesh.j@staff.sab.ac.lk", sport: "Athletics", assignedDate: "05 Mar 2025", status: "Active" },
  { id: 4, name: "Ruwan Fernando", email: "ruwan.f@staff.sab.ac.lk", sport: "Cricket", assignedDate: "20 Mar 2025", status: "Active" },
];

export async function GET() {
  return NextResponse.json({
    success: true,
    data: mockAssignments,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    return NextResponse.json({
      success: true,
      message: "Admin assigned successfully",
      data: { id: Date.now(), ...body, assignedDate: new Date().toISOString().split("T")[0], status: "Active" },
    });
  } catch {
    return NextResponse.json({ success: false, message: "Invalid payload" }, { status: 400 });
  }
}
