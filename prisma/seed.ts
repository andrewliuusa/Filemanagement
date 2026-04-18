import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  // Create admin user
  const adminPassword = await bcrypt.hash("admin123", 10);
  const admin = await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: {
      name: "System Admin",
      email: "admin@example.com",
      password: adminPassword,
      role: "ADMIN",
    },
  });

  // Create a regular user
  const userPassword = await bcrypt.hash("user123", 10);
  const user = await prisma.user.upsert({
    where: { email: "user@example.com" },
    update: {},
    create: {
      name: "Test User",
      email: "user@example.com",
      password: userPassword,
      role: "USER",
    },
  });

  // Create a product manager user with firmware permission
  const pmPassword = await bcrypt.hash("pm123456", 10);
  const pm = await prisma.user.upsert({
    where: { email: "pm@example.com" },
    update: {},
    create: {
      name: "Product Manager",
      email: "pm@example.com",
      password: pmPassword,
      role: "USER",
    },
  });

  // Product Manager: full firmware management permission
  await prisma.firmwarePermission.upsert({
    where: { userId: pm.id },
    update: { canManage: true },
    create: { userId: pm.id, canManage: true },
  });

  // Regular user: view/download only
  await prisma.firmwarePermission.upsert({
    where: { userId: user.id },
    update: { canManage: false },
    create: { userId: user.id, canManage: false },
  });

  // Create department folders
  const engineering = await prisma.folder.upsert({
    where: { id: "folder-engineering" },
    update: {},
    create: { id: "folder-engineering", name: "Engineering", parentId: null },
  });

  const software = await prisma.folder.upsert({
    where: { id: "folder-software" },
    update: {},
    create: { id: "folder-software", name: "Software", parentId: engineering.id },
  });

  const hardware = await prisma.folder.upsert({
    where: { id: "folder-hardware" },
    update: {},
    create: { id: "folder-hardware", name: "Hardware", parentId: engineering.id },
  });

  const sales = await prisma.folder.upsert({
    where: { id: "folder-sales" },
    update: {},
    create: { id: "folder-sales", name: "Sales", parentId: null },
  });

  // Grant user download permission to software folder
  await prisma.folderPermission.upsert({
    where: { userId_folderId: { userId: user.id, folderId: software.id } },
    update: {},
    create: {
      userId: user.id,
      folderId: software.id,
      canUpload: false,
      canDownload: true,
      canDelete: false,
    },
  });

  console.log("✅ Seed completed successfully!");
  console.log("\nTest accounts:");
  console.log("  Admin:   admin@example.com / admin123");
  console.log("  User:    user@example.com / user123");
  console.log("  PM:      pm@example.com / pm123456 (has firmware permission)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
