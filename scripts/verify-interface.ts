import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SIDEBAR_ITEMS } from "../lib/sidebar-navigation";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const embeddedRoutes = [
  ["mrp", "mrp.html"],
  ["production-planning", "production-planning.html"],
  ["factory-inventory", "factory-inventory.html"],
  ["production-execution", "production-execution.html"],
  ["machine-dashboard", "machine-dashboard.html"],
  ["reports", "reports.html"],
] as const;

const workspaceDocuments = [
  ...embeddedRoutes.map(([, document]) => document),
  "mrp-procurement-schedule.html",
  "sales-commitment.html",
];

async function verifyInterface() {
  assert.equal(SIDEBAR_ITEMS.length, 15, "The app shell must expose all authenticated routes");
  assert.equal(new Set(SIDEBAR_ITEMS.map(({ href }) => href)).size, SIDEBAR_ITEMS.length);

  for (const [route] of embeddedRoutes) {
    const source = await readFile(path.join(root, "app", "(erp)", route, "page.tsx"), "utf8");
    assert.match(source, /EmbeddedWorkspace/);
  }

  for (const document of workspaceDocuments) {
    const source = await readFile(path.join(root, "public", document), "utf8");
    assert.match(source, /workspace-foundation\.css/);
  }

  console.log(
    `Interface checks passed: ${SIDEBAR_ITEMS.length} routes, ${embeddedRoutes.length} embedded pages, ${workspaceDocuments.length} shared workspaces.`,
  );
}

void verifyInterface();
