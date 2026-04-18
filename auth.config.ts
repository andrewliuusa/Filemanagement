import type { NextAuthConfig } from "next-auth";
import { prisma } from "@/lib/prisma";

export const authConfig: NextAuthConfig = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.hasFirmwareAccess = user.hasFirmwareAccess;
        token.hasFirmwareManage = user.hasFirmwareManage;
      }
      // Refresh name and role from DB on every token refresh
      if (token.id) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id },
          select: { name: true, role: true },
        });
        if (dbUser) {
          token.name = dbUser.name;
          token.role = dbUser.role;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id ?? "";
        session.user.name = token.name ?? "";
        session.user.role = token.role ?? "USER";
        session.user.hasFirmwareAccess = token.hasFirmwareAccess ?? false;
        session.user.hasFirmwareManage = token.hasFirmwareManage ?? false;
      }
      return session;
    },
  },
  providers: [],
};
