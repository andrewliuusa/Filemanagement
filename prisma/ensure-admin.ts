import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  const userCount = await prisma.user.count();
  if (userCount > 0) {
    console.log(`ℹ️  ${userCount} user(s) already present — skipping admin bootstrap.`);
    return;
  }

  const email = process.env.DEFAULT_ADMIN_EMAIL?.trim() || "admin@example.com";
  const password = process.env.DEFAULT_ADMIN_PASSWORD?.trim() || "admin123";
  const name = process.env.DEFAULT_ADMIN_NAME?.trim() || "System Admin";

  const hash = await bcrypt.hash(password, 10);
  await prisma.user.create({
    data: { name, email, password: hash, role: "ADMIN" },
  });

  console.log("✅ Default admin account created.");
  console.log(`   Email:    ${email}`);
  if (!process.env.DEFAULT_ADMIN_PASSWORD) {
    console.log(`   Password: ${password}   ⚠️  CHANGE THIS IMMEDIATELY AFTER FIRST LOGIN`);
  } else {
    console.log(`   Password: (from DEFAULT_ADMIN_PASSWORD env var)`);
  }
}

main()
  .catch((e) => {
    console.error("❌ Failed to bootstrap admin:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
