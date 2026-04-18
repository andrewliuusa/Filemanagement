import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getFirmwarePermission } from "@/lib/firmware-permission";
import { NextRequest, NextResponse } from "next/server";
import { streamDownload } from "@/lib/stream-download";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { hasFirmwareAccess, hasFirmwareManage } = await getFirmwarePermission(session.user.id, session.user.role);
  if (!hasFirmwareAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const firmware = await prisma.firmware.findUnique({ where: { id } });
  if (!firmware) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (!hasFirmwareManage && firmware.status !== "RELEASED") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return streamDownload(req, firmware.path, firmware.originalName);
}
