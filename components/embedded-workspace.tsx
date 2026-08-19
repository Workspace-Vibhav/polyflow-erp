"use client";

import { useEffect, useRef } from "react";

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
  const frameRef = useRef<HTMLIFrameElement>(null);
  const observerRef = useRef<ResizeObserver | null>(null);

  function resizeFrame() {
    const frame = frameRef.current;
    const document = frame?.contentDocument;
    if (!frame || !document) return;
    const height = Math.max(
      document.documentElement.scrollHeight,
      document.body?.scrollHeight || 0,
      540,
    );
    frame.style.height = `${height}px`;
  }

  function handleLoad() {
    observerRef.current?.disconnect();
    resizeFrame();
    const document = frameRef.current?.contentDocument;
    if (!document || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(resizeFrame);
    observer.observe(document.documentElement);
    if (document.body) observer.observe(document.body);
    observerRef.current = observer;
  }

  useEffect(() => {
    window.addEventListener("resize", resizeFrame);
    return () => {
      window.removeEventListener("resize", resizeFrame);
      observerRef.current?.disconnect();
    };
  }, []);

  return (
    <section className="workspace-host" aria-label={workspace.title}>
      <h1 className="sr-only">{workspace.title}</h1>
      <iframe
        ref={frameRef}
        title={workspace.title}
        src={workspace.src}
        className="workspace-frame"
        scrolling="no"
        onLoad={handleLoad}
      />
    </section>
  );
}
