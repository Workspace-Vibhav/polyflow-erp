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
  assert.equal(SIDEBAR_ITEMS.length, 16, "The app shell must expose all authenticated routes");
  assert.equal(new Set(SIDEBAR_ITEMS.map(({ href }) => href)).size, SIDEBAR_ITEMS.length);
  assert.equal(
    SIDEBAR_ITEMS.some(({ href, label }) => href === "/bom" && label === "BOM workspace"),
    true,
    "The BOM workspace must be reachable before downstream MRP planning",
  );

  const bomPage = await readFile(path.join(root, "app", "(erp)", "bom", "page.tsx"), "utf8");
  assert.match(bomPage, /BomWorkspace/);

  const wrangler = JSON.parse(await readFile(path.join(root, "wrangler.jsonc"), "utf8")) as {
    assets?: {
      html_handling?: string;
      not_found_handling?: string;
      run_worker_first?: boolean | string[];
    };
  };
  assert.equal(
    wrangler.assets?.html_handling,
    "none",
    "Exact .html workspace documents must not alias extensionless authenticated routes",
  );
  assert.equal(
    wrangler.assets?.not_found_handling,
    "none",
    "Extensionless asset misses must fall through to the Next worker",
  );
  assert.equal(
    wrangler.assets?.run_worker_first,
    undefined,
    "Exact workspace assets should remain asset-first",
  );

  for (const [route, document] of embeddedRoutes) {
    const source = await readFile(path.join(root, "app", "(erp)", route, "page.tsx"), "utf8");
    assert.match(source, /EmbeddedWorkspace/);
    assert.equal(
      SIDEBAR_ITEMS.some(({ href }) => href === `/${route}`),
      true,
      `/${route} must remain reachable from the shared app shell`,
    );
    assert.equal(document, `${route}.html`, `The ${route} collision pair must stay explicit and verified`);
  }

  for (const document of workspaceDocuments) {
    const source = await readFile(path.join(root, "public", document), "utf8");
    assert.match(source, /workspace-foundation\.css/);
  }

  console.log(
    `Interface checks passed: ${SIDEBAR_ITEMS.length} routes, ${embeddedRoutes.length} collision-safe embedded pages, ${workspaceDocuments.length} shared workspaces.`,
  );
}

void verifyInterface();
