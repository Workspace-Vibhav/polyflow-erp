export type SidebarItem = {
  id: string;
  href: string;
  label: string;
};

export type SidebarSection = {
  id: string;
  label: string;
  items: readonly SidebarItem[];
};

export const SIDEBAR_SECTIONS: readonly SidebarSection[] = [
  {
    id: "overview",
    label: "Overview",
    items: [{ id: "dashboard", href: "/dashboard", label: "Dashboard" }],
  },
  {
    id: "formulation",
    label: "Formulation",
    items: [{ id: "bom", href: "/bom", label: "BOM workspace" }],
  },
  {
    id: "planning",
    label: "Planning",
    items: [
      { id: "sales-planning", href: "/sales-planning", label: "Sales planning" },
      { id: "mrp", href: "/mrp", label: "MRP & supply" },
      { id: "production-planning", href: "/production-planning", label: "Production planning" },
      { id: "procurement", href: "/procurement", label: "Procurement" },
    ],
  },
  {
    id: "operations",
    label: "Operations",
    items: [
      { id: "receiving", href: "/receiving", label: "Receiving & aging" },
      { id: "factory-inventory", href: "/factory-inventory", label: "Factory inventory" },
      { id: "production-execution", href: "/production-execution", label: "Production entry" },
      { id: "machine-dashboard", href: "/machine-dashboard", label: "Machines" },
    ],
  },
  {
    id: "inventory",
    label: "Inventory",
    items: [
      { id: "inventory", href: "/inventory", label: "Inventory ledger" },
      { id: "inventory-visualization", href: "/inventory-visualization", label: "Warehouse racks" },
    ],
  },
  {
    id: "system",
    label: "Insights & system",
    items: [
      { id: "reports", href: "/reports", label: "Reports" },
      { id: "integrations", href: "/integrations", label: "Integrations" },
      { id: "email-outbox", href: "/email-outbox", label: "Email outbox" },
      { id: "settings", href: "/settings", label: "Settings" },
    ],
  },
] as const;

export const SIDEBAR_ITEMS = SIDEBAR_SECTIONS.flatMap((section) => section.items);

const ids = new Set(SIDEBAR_ITEMS.map((item) => item.id));
const hrefs = new Set(SIDEBAR_ITEMS.map((item) => item.href));

if (ids.size !== SIDEBAR_ITEMS.length || hrefs.size !== SIDEBAR_ITEMS.length) {
  throw new Error("Sidebar navigation ids and paths must be unique.");
}

export function isSidebarItemActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getSidebarItem(pathname: string) {
  return SIDEBAR_ITEMS.find((item) => isSidebarItemActive(pathname, item.href));
}
