import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// Recursively get all descendant folder IDs
async function getAllDescendantIds(folderId: string): Promise<string[]> {
  const children = await prisma.folder.findMany({
    where: { parentId: folderId },
    select: { id: true },
  });
  const ids: string[] = [];
  for (const child of children) {
    ids.push(child.id);
    const grandchildren = await getAllDescendantIds(child.id);
    ids.push(...grandchildren);
  }
  return ids;
}

// GET /api/folders/[id]/permissions
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const permissions = await prisma.folderPermission.findMany({
    where: { folderId: id },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  return NextResponse.json(permissions);
}

// PUT /api/folders/[id]/permissions
// cascade=true syncs permissions to all subfolders
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: folderId } = await params;
  const { userId, canUpload, canDownload, canDelete, cascade = true } = await req.json();

  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  // Target folder + all descendant folders
  const targetIds = [folderId];
  if (cascade) {
    const descendants = await getAllDescendantIds(folderId);
    targetIds.push(...descendants);
  }

  await prisma.$transaction(
    targetIds.map((id) =>
      prisma.folderPermission.upsert({
        where: { userId_folderId: { userId, folderId: id } },
        update: { canUpload, canDownload, canDelete },
        create: { userId, folderId: id, canUpload, canDownload, canDelete },
      })
    )
  );

  return NextResponse.json({ success: true, affectedFolders: targetIds.length });
}

// DELETE /api/folders/[id]/permissions?userId=xxx&cascade=true
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: folderId } = await params;
  const userId = req.nextUrl.searchParams.get("userId");
  const cascade = req.nextUrl.searchParams.get("cascade") !== "false";

  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  const targetIds = [folderId];
  if (cascade) {
    const descendants = await getAllDescendantIds(folderId);
    targetIds.push(...descendants);
  }

  await prisma.folderPermission.deleteMany({
    where: { userId, folderId: { in: targetIds } },
  });

  return NextResponse.json({ success: true });
}
