import { prisma } from "@/lib/prisma";

/**
 * Query user's firmware permission from DB in real-time (not from JWT)
 */
export async function getFirmwarePermission(userId: string, role: string) {
  if (role === "ADMIN") {
    return { hasFirmwareAccess: true, hasFirmwareManage: true };
  }

  const perm = await prisma.firmwarePermission.findUnique({
    where: { userId },
  });

  return {
    hasFirmwareAccess: !!perm,
    hasFirmwareManage: !!perm && perm.canManage,
  };
}
