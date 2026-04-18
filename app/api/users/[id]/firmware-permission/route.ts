import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// PUT /api/users/[id]/firmware-permission
// body: { canManage: boolean } - false=view/download, true=full management
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: userId } = await params;
  const { canManage = false } = await req.json().catch(() => ({}));

  await prisma.firmwarePermission.upsert({
    where: { userId },
    update: { canManage },
    create: { userId, canManage },
  });

  return NextResponse.json({ success: true });
}

// DELETE /api/users/[id]/firmware-permission - revoke all permissions
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: userId } = await params;
  await prisma.firmwarePermission.deleteMany({ where: { userId } });
  return NextResponse.json({ success: true });
}
