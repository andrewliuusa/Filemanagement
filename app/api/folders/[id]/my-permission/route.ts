import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: folderId } = await params;

  if (session.user.role === "ADMIN") {
    return NextResponse.json({ canUpload: true, canDownload: true, canDelete: true });
  }

  const perm = await prisma.folderPermission.findUnique({
    where: { userId_folderId: { userId: session.user.id, folderId } },
  });

  if (!perm) {
    return NextResponse.json({ canUpload: false, canDownload: false, canDelete: false });
  }

  return NextResponse.json({
    canUpload: perm.canUpload,
    canDownload: perm.canDownload,
    canDelete: perm.canDelete,
  });
}
