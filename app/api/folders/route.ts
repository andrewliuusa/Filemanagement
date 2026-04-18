import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// GET /api/folders - get all folders with hierarchy
export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const isAdmin = session.user.role === "ADMIN";

  if (isAdmin) {
    const folders = await prisma.folder.findMany({
      orderBy: { name: "asc" },
    });
    return NextResponse.json(folders);
  }

  // Non-admin: only folders where user has any permission
  const permissions = await prisma.folderPermission.findMany({
    where: { userId: session.user.id },
    include: { folder: true },
  });

  const folderIds = new Set(permissions.map((p) => p.folderId));
  const folders = await prisma.folder.findMany({
    orderBy: { name: "asc" },
  });

  // Include all ancestors of permitted folders so hierarchy renders correctly
  function getAllAncestorIds(folderId: string, folderMap: Map<string, any>): string[] {
    const folder = folderMap.get(folderId);
    if (!folder?.parentId) return [];
    return [folder.parentId, ...getAllAncestorIds(folder.parentId, folderMap)];
  }

  const folderMap = new Map(folders.map((f) => [f.id, f]));
  const visibleIds = new Set<string>(folderIds);
  for (const id of folderIds) {
    getAllAncestorIds(id, folderMap).forEach((aid) => visibleIds.add(aid));
  }

  return NextResponse.json(folders.filter((f) => visibleIds.has(f.id)));
}

// POST /api/folders - create folder (admin only)
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { name, parentId } = body;

  if (!name?.trim()) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const folder = await prisma.folder.create({
    data: { name: name.trim(), parentId: parentId || null },
  });

  return NextResponse.json(folder, { status: 201 });
}
