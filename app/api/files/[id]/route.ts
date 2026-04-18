import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { unlink } from "fs/promises";

// DELETE /api/files/[id]
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const file = await prisma.file.findUnique({ where: { id } });
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isAdmin = session.user.role === "ADMIN";

  if (!isAdmin) {
    const perm = await prisma.folderPermission.findUnique({
      where: { userId_folderId: { userId: session.user.id, folderId: file.folderId } },
    });
    if (!perm || !perm.canDelete) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  // Delete from disk
  try {
    await unlink(file.path);
  } catch {
    // File might not exist on disk, continue
  }

  await prisma.file.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
