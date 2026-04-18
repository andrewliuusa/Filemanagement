import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// PATCH /api/product-categories/[id] - rename (admin only)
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

  const existing = await prisma.productCategory.findFirst({
    where: { name: name.trim(), NOT: { id } },
  });
  if (existing) {
    return NextResponse.json({ error: "Category already exists" }, { status: 409 });
  }

  // Also update firmware records that reference the old name
  const old = await prisma.productCategory.findUnique({ where: { id } });
  if (!old) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [category] = await prisma.$transaction([
    prisma.productCategory.update({ where: { id }, data: { name: name.trim() } }),
    prisma.firmware.updateMany({
      where: { productCategory: old.name },
      data: { productCategory: name.trim() },
    }),
  ]);

  return NextResponse.json(category);
}

// DELETE /api/product-categories/[id] - delete (admin only)
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const category = await prisma.productCategory.findUnique({ where: { id } });
  if (!category) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Clear productCategory on firmware that used this category
  await prisma.$transaction([
    prisma.firmware.updateMany({
      where: { productCategory: category.name },
      data: { productCategory: null },
    }),
    prisma.productCategory.delete({ where: { id } }),
  ]);

  return NextResponse.json({ success: true });
}
