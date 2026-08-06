"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
  isSidebarItemActive,
  SIDEBAR_ITEMS,
} from "@/lib/sidebar-navigation";

export function Sidebar({
  user,
}: {
  user: { name: string; email: string; role: string };
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <aside
      className="flex min-h-screen w-full flex-col bg-white text-[#a3a9b3] md:fixed md:inset-y-0 md:left-0 md:w-44"
      style={{ fontFamily: "var(--font-dm-sans), 'DM Sans', sans-serif" }}
    >
      <div className="px-6 pb-0 pt-7">
        <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#212429]">
          POLYFLOW
        </div>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 px-6 pb-8 pt-14">
        <ul className="flex flex-col gap-8">
          {SIDEBAR_ITEMS.map(({ href, label }) => {
            const active = isSidebarItemActive(pathname, href);

            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`block max-w-[117px] text-[12.8px] font-medium leading-[15px] transition-colors hover:text-[#212429] ${
                    active ? "font-semibold text-[#212429]" : "text-[#a3a9b3]"
                  }`}
                >
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="px-6 pb-6">
        <button
          type="button"
          onClick={logout}
          aria-label={`Sign out ${user.name}`}
          className="text-[12.8px] font-medium leading-[15px] text-[#a3a9b3] transition-colors hover:text-[#212429]"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}
