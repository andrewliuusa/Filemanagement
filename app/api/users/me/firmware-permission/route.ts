import { auth } from "@/auth";
import { getFirmwarePermission } from "@/lib/firmware-permission";
import { NextResponse } from "next/server";

// GET /api/users/me/firmware-permission - query current user's firmware permission in real-time
export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perm = await getFirmwarePermission(session.user.id, session.user.role);
  return NextResponse.json(perm);
}
