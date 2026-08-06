export type SidebarItem = {
  href: string;
  label: string;
};

export const SIDEBAR_ITEMS: readonly SidebarItem[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/sales-planning", label: "Sales Planning" },
  { href: "/mrp", label: "MRP & Others" },
  { href: "/production-planning", label: "Production" },
  { href: "/procurement", label: "Procurement" },
  { href: "/receiving", label: "Inventory Aging" },
  { href: "/factory-inventory", label: "Factory Inventory" },
  { href: "/production-execution", label: "Production Entry" },
  { href: "/machine-dashboard", label: "14-Machine Dashboard" },
  { href: "/reports", label: "Reports" },
] as const;

export function isSidebarItemActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
