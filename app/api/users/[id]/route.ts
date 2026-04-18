import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";

// PATCH /api/users/[id] - update user details
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const { name, email, password, role, company, department } = await req.json();

  const updateData: any = {};
  if (name !== undefined) updateData.name = name.trim();
  if (email !== undefined) {
    const trimmed = email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: trimmed } });
    if (existing && existing.id !== id) {
      return NextResponse.json({ error: "Email already exists" }, { status: 409 });
    }
    updateData.email = trimmed;
  }
  if (password) {
    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
    }
    updateData.password = await bcrypt.hash(password, 10);
  }
  if (role !== undefined) updateData.role = role === "ADMIN" ? "ADMIN" : "USER";
  if (company !== undefined) updateData.company = company?.trim() || null;
  if (department !== undefined) updateData.department = department?.trim() || null;

  const user = await prisma.user.update({
    where: { id },
    data: updateData,
    select: {
      id: true, name: true, email: true, role: true,
      company: true, department: true, createdAt: true,
      firmwarePermission: { select: { id: true, canManage: true } },
    },
  });

  return NextResponse.json(user);
}

// DELETE /api/users/[id]
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  if (id === session.user.id) {
    return NextResponse.json({ error: "Cannot delete yourself" }, { status: 400 });
  }

  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
