import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { streamDownload } from "@/lib/stream-download";

export async function GET(
  req: NextRequest,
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
    if (!perm || !perm.canDownload) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  return streamDownload(req, file.path, file.originalName, file.mimeType);
}
