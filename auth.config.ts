import type { NextAuthConfig } from "next-auth";
import { prisma } from "@/lib/prisma";

export const authConfig: NextAuthConfig = {
  // Self-hosted deployments (behind Nginx/reverse proxy, bare IP, custom domain)
  // must opt into trusting the incoming Host header. Without this Auth.js v5
  // rejects the request with UntrustedHost and the login endpoint 500s.
  trustHost: true,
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
      // Always populate session.user with safe defaults so downstream code can
      // rely on role/flags being present even when the JWT is malformed.
      session.user = {
        ...session.user,
        id: token?.id ?? session.user?.id ?? "",
        name: token?.name ?? session.user?.name ?? "",
        role: token?.role ?? "USER",
        hasFirmwareAccess: token?.hasFirmwareAccess ?? false,
        hasFirmwareManage: token?.hasFirmwareManage ?? false,
      };
      return session;
    },
  },
  providers: [],
};
