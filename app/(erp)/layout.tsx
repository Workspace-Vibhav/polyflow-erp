import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Sidebar } from "@/components/sidebar";

export default async function ErpLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <div className="min-h-screen">
    <Sidebar user={user}/>
    <main className="p-4 sm:p-6 md:ml-44 md:p-8">{children}</main>
  </div>;
}
