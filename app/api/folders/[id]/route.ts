import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// DELETE /api/folders/[id] - delete folder (admin only)
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const children = await prisma.folder.count({ where: { parentId: id } });
  if (children > 0) {
    return NextResponse.json(
      { error: "Please delete sub-folders first" },
      { status: 400 }
    );
  }

  await prisma.folder.delete({ where: { id } });
  return NextResponse.json({ success: true });
}

// PATCH /api/folders/[id] - rename folder (admin only)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { name } = await req.json();

  if (!name?.trim()) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const folder = await prisma.folder.update({
    where: { id },
    data: { name: name.trim() },
  });

  return NextResponse.json(folder);
}
