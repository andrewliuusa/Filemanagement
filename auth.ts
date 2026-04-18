import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { authConfig } from "./auth.config";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await prisma.user.findUnique({
          where: { email: credentials.email as string },
          include: { firmwarePermission: true },
        });

        if (!user) return null;

        const passwordMatch = await bcrypt.compare(
          credentials.password as string,
          user.password
        );

        if (!passwordMatch) return null;

        const isAdmin = user.role === "ADMIN";
        const hasFirmwareAccess = isAdmin || !!user.firmwarePermission;
        const hasFirmwareManage = isAdmin || (!!user.firmwarePermission && user.firmwarePermission.canManage);

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          hasFirmwareAccess,
          hasFirmwareManage,
        };
      },
    }),
  ],
});
