import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// Valid config keys
const VALID_KEYS = ["siteProtocol", "siteDomain", "sitePort"] as const;

// GET /api/system-config - read all system config (any authenticated user)
export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const configs = await prisma.systemConfig.findMany();
  const result: Record<string, string> = {};
  for (const c of configs) {
    result[c.key] = c.value;
  }

  return NextResponse.json(result);
}

// PUT /api/system-config - update system config (admin only)
export async function PUT(req: NextRequest) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();

  // Validate keys
  const entries: { key: string; value: string }[] = [];
  for (const key of VALID_KEYS) {
    if (key in body) {
      entries.push({ key, value: String(body[key]).trim() });
    }
  }

  // Upsert each config entry
  await prisma.$transaction(
    entries.map(({ key, value }) =>
      prisma.systemConfig.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      })
    )
  );

  // Return updated config
  const configs = await prisma.systemConfig.findMany();
  const result: Record<string, string> = {};
  for (const c of configs) {
    result[c.key] = c.value;
  }

  return NextResponse.json(result);
}
