import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface User {
    role: string;
    hasFirmwareAccess: boolean;
    hasFirmwareManage: boolean;
  }

  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      role: string;
      hasFirmwareAccess: boolean;
      hasFirmwareManage: boolean;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: string;
    hasFirmwareAccess?: boolean;
    hasFirmwareManage?: boolean;
  }
}
