import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getFirmwarePermission } from "@/lib/firmware-permission";
import { NextRequest, NextResponse } from "next/server";
import { unlink } from "fs/promises";

// PATCH /api/firmware/[id] - requires manage permission
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { hasFirmwareManage } = await getFirmwarePermission(session.user.id, session.user.role);
  if (!hasFirmwareManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();
  const { status, modelName, version, description, productCategory } = body;

  const validStatuses = ["DRAFT", "RELEASED", "EOL"];
  if (status && !validStatuses.includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const updateData: any = {};
  if (status) updateData.status = status;
  if (modelName) updateData.modelName = modelName.trim();
  if (version) updateData.version = version.trim();
  if (description !== undefined) updateData.description = description?.trim() || null;
  if (productCategory !== undefined) updateData.productCategory = productCategory?.trim() || null;

  const firmware = await prisma.firmware.update({ where: { id }, data: updateData });
  return NextResponse.json(firmware);
}

// DELETE /api/firmware/[id] - requires manage permission
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const fwPerm = await getFirmwarePermission(session.user.id, session.user.role);
  if (!fwPerm.hasFirmwareManage) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const firmware = await prisma.firmware.findUnique({ where: { id } });
  if (!firmware) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try { await unlink(firmware.path); } catch {}

  await prisma.firmware.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
