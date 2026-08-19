import { BomWorkspace } from "@/components/bom-workspace";

export default function BomPreviewPage() {
  return (
    <main className="min-h-screen bg-[var(--canvas)] p-4 sm:p-6 lg:p-8">
      <BomWorkspace />
    </main>
  );
}
