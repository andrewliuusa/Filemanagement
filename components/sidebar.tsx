"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import { FolderOpen, Cpu, Settings, LogOut, User } from "lucide-react";

interface SidebarUser {
  id?: string;
  name?: string | null;
  email?: string | null;
  role?: string;
  hasFirmwareAccess?: boolean;
  hasFirmwareManage?: boolean;
}

export default function Sidebar({ user }: { user?: SidebarUser | null }) {
  const pathname = usePathname();
  const isAdmin = user?.role === "ADMIN";

  const [firmwarePerm, setFirmwarePerm] = useState({
    hasFirmwareAccess: !!user?.hasFirmwareAccess,
    hasFirmwareManage: !!user?.hasFirmwareManage,
  });

  useEffect(() => {
    if (isAdmin || !user?.id) return;
    fetch("/api/users/me/firmware-permission")
      .then((r) => r.ok ? r.json() : null)
      .then((data) => { if (data) setFirmwarePerm(data); });
  }, [isAdmin, user?.id]);

  const navItems = [
    { href: "/files", label: "Files", icon: FolderOpen, show: true },
    { href: "/firmware", label: "Firmware", icon: Cpu, show: isAdmin || firmwarePerm.hasFirmwareAccess },
    { href: "/settings", label: "Settings", icon: Settings, show: isAdmin },
  ];

  return (
    <div className="w-56 flex-shrink-0 bg-white border-r border-gray-200 flex flex-col">
      <div className="h-16 flex items-center px-5 border-b border-gray-200">
        <span className="text-base font-bold text-gray-900">Management</span>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {navItems.filter((i) => i.show).map((item) => {
          const Icon = item.icon;
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                active
                  ? "bg-blue-50 text-blue-700"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              )}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-gray-200">
        <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-gray-50 mb-2">
          <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
            <User className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-gray-900 truncate">{user?.name ?? ""}</p>
            <p className="text-xs text-gray-400 truncate">
              {isAdmin ? "Admin" : firmwarePerm.hasFirmwareManage ? "Firmware Manager" : "User"}
            </p>
          </div>
        </div>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
