import { auth } from "@/auth";
import { redirect } from "next/navigation";
import AuthSessionProvider from "@/components/session-provider";
import Sidebar from "@/components/sidebar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <AuthSessionProvider>
      <div className="flex h-screen overflow-hidden bg-gray-50">
        <Sidebar user={session.user} />
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </AuthSessionProvider>
  );
}
