"use client";

import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  BarChart3,
  Boxes,
  Calculator,
  CalendarRange,
  ClipboardCheck,
  Database,
  Factory,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  Send,
  Settings,
  ShoppingCart,
  Warehouse,
  X,
} from "@/components/icons";
import {
  getSidebarItem,
  isSidebarItemActive,
  SIDEBAR_SECTIONS,
} from "@/lib/sidebar-navigation";

type ShellUser = { name: string; email: string; role: string };

const navigationIcons: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  "sales-planning": CalendarRange,
  mrp: Calculator,
  "production-planning": Factory,
  procurement: ShoppingCart,
  receiving: ClipboardCheck,
  "factory-inventory": Warehouse,
  "production-execution": Boxes,
  "machine-dashboard": Gauge,
  inventory: Database,
  "inventory-visualization": Warehouse,
  reports: BarChart3,
  integrations: Database,
  "email-outbox": Send,
  settings: Settings,
};

function Navigation({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav aria-label="Primary navigation" className="app-navigation">
      {SIDEBAR_SECTIONS.map((section) => (
        <div key={section.id} className="app-navigation-group">
          <div className="app-navigation-label">{section.label}</div>
          <ul className="app-navigation-list">
            {section.items.map((item) => {
              const Icon = navigationIcons[item.id] ?? Boxes;
              const active = isSidebarItemActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    title={item.label}
                    className="app-navigation-link"
                    onClick={onNavigate}
                  >
                    <Icon aria-hidden="true" size={17} strokeWidth={active ? 2 : 1.5} />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <Link href="/dashboard" className="app-brand" aria-label="PolyFlow dashboard">
      <span className="app-brand-mark" aria-hidden="true"><Factory size={18} strokeWidth={1.8} /></span>
      <span>
        <strong>PolyFlow</strong>
        <small>Operations ERP</small>
      </span>
    </Link>
  );
}

function Account({ user, onLogout }: { user: ShellUser; onLogout: () => void }) {
  const initials = user.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="app-account">
      <span className="app-account-avatar" aria-hidden="true">{initials}</span>
      <span className="app-account-copy">
        <strong>{user.name}</strong>
        <small>{user.role}</small>
      </span>
      <button type="button" className="app-account-logout" onClick={onLogout} aria-label={`Sign out ${user.name}`}>
        <LogOut aria-hidden="true" size={17} strokeWidth={1.6} />
      </button>
    </div>
  );
}

export function AppShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const currentItem = getSidebarItem(pathname);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (drawerOpen && !dialog.open) dialog.showModal();
    if (!drawerOpen && dialog.open) dialog.close();
  }, [drawerOpen]);

  useEffect(() => setDrawerOpen(false), [pathname]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  function closeDrawer() {
    setDrawerOpen(false);
    requestAnimationFrame(() => menuButtonRef.current?.focus());
  }

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">Skip to content</a>

      <aside className="app-rail">
        <Brand />
        <Navigation pathname={pathname} />
        <Account user={user} onLogout={logout} />
      </aside>

      <div className="app-workspace">
        <header className="app-mobile-header">
          <button
            ref={menuButtonRef}
            type="button"
            className="app-mobile-menu"
            onClick={() => setDrawerOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={drawerOpen}
            aria-controls="mobile-navigation"
          >
            <Menu aria-hidden="true" size={20} />
            <span className="sr-only">Open navigation</span>
          </button>
          <span className="app-mobile-title">{currentItem?.label ?? "PolyFlow"}</span>
          <span className="app-mobile-mark" aria-hidden="true">PF</span>
        </header>

        <main id="main-content" className="app-main" tabIndex={-1}>{children}</main>
      </div>

      <dialog
        ref={dialogRef}
        id="mobile-navigation"
        className="app-drawer"
        aria-label="Navigation"
        onClose={() => setDrawerOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDrawer();
        }}
      >
        <div className="app-drawer-panel">
          <div className="app-drawer-header">
            <Brand />
            <button type="button" className="app-drawer-close" onClick={closeDrawer} aria-label="Close navigation">
              <X aria-hidden="true" size={20} />
            </button>
          </div>
          <Navigation pathname={pathname} onNavigate={closeDrawer} />
          <Account user={user} onLogout={logout} />
        </div>
      </dialog>
    </div>
  );
}
