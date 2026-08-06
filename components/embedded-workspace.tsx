const workspaces = {
  mrp: { title: "Material requirement planning", src: "/mrp.html" },
  "production-planning": { title: "Production planning", src: "/production-planning.html" },
  "factory-inventory": { title: "Factory inventory", src: "/factory-inventory.html" },
  "production-execution": { title: "Production execution", src: "/production-execution.html" },
  "machine-dashboard": { title: "Production machines", src: "/machine-dashboard.html" },
  reports: { title: "Reports and exports", src: "/reports.html" },
} as const;

export type WorkspaceId = keyof typeof workspaces;

export function EmbeddedWorkspace({ id }: { id: WorkspaceId }) {
  const workspace = workspaces[id];
  return (
    <section className="workspace-host" aria-label={workspace.title}>
      <h1 className="sr-only">{workspace.title}</h1>
      <iframe
        title={workspace.title}
        src={workspace.src}
        className="workspace-frame"
      />
    </section>
  );
}
