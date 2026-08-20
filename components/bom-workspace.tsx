"use client";

import { useMemo, useState, type ReactNode } from "react";

import { Check, Plus, X } from "@/components/icons";
import { calculateBomMetrics, calculateMaterialRequirement, validateBomForApproval } from "@/lib/bom";
import {
  applyBomDemoAction,
  createSeededBomWorkspace,
  type BomRecipe,
} from "@/lib/bom-demo";

function money(value: number, digits = 0) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value);
}

function number(value: number, digits = 1) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value);
}

export function BomWorkspace() {
  const [data, setData] = useState(() => createSeededBomWorkspace());
  const [gradeId, setGradeId] = useState("grade-g1");
  const [recipeId, setRecipeId] = useState("g1-v1");
  const [mode, setMode] = useState<"full" | "changes">("full");
  const [message, setMessage] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);

  const grade = data.grades.find((item) => item.id === gradeId) || data.grades[0];
  const activeRecipe = grade.recipes.find((recipe) => recipe.status === "Active") || grade.recipes[0];
  const selectedRecipe = grade.recipes.find((recipe) => recipe.id === recipeId) || activeRecipe;
  const isDraft = selectedRecipe.status !== "Active";
  const targetTon = data.targetTonByGrade[grade.id] || 0;

  function metrics(recipe: BomRecipe) {
    return calculateBomMetrics({
      sellingPricePerKg: grade.sellingPricePerKg,
      targetTon,
      lines: recipe.lines.map((line) => ({ qtyPerTonKg: line.qtyPerTonKg, ratePerKg: line.material.baseRatePerKg })),
    });
  }

  const selectedMetrics = metrics(selectedRecipe);
  const activeMetrics = metrics(activeRecipe);
  const validation = validateBomForApproval(selectedRecipe.lines);
  const materialRequirements = selectedRecipe.lines.map((line) => calculateMaterialRequirement({
    qtyPerTonKg: line.qtyPerTonKg,
    targetTon,
    inventoryKg: data.rawInventoryByMaterial[line.materialId] || 0,
  }));
  const requiredKg = materialRequirements.reduce((sum, item) => sum + item.requiredKg, 0);
  const shortfallKg = materialRequirements.reduce((sum, item) => sum + item.shortfallKg, 0);
  const coverage = requiredKg ? ((requiredKg - shortfallKg) / requiredKg) * 100 : 100;
  const maxLeadTime = Math.max(0, ...selectedRecipe.lines.map((line) => line.material.leadTimeDays));
  const leadRisk = maxLeadTime >= 8 ? "High" : maxLeadTime >= 5 ? "Medium" : maxLeadTime ? "Low" : "None";

  const changes = useMemo(() => {
    if (!isDraft) return [];
    const rows: Array<{ label: string; old: string; next: string }> = [];
    const maximum = Math.max(activeRecipe.lines.length, selectedRecipe.lines.length);
    for (let index = 0; index < maximum; index += 1) {
      const before = activeRecipe.lines[index];
      const after = selectedRecipe.lines[index];
      if (!before && after) rows.push({ label: "Added material", old: "—", next: after.material.name });
      else if (before && !after) rows.push({ label: "Removed material", old: before.material.name, next: "—" });
      else if (before && after) {
        if (before.materialId !== after.materialId) rows.push({ label: before.material.type, old: before.material.name, next: after.material.name });
        if (before.qtyPerTonKg !== after.qtyPerTonKg) rows.push({ label: `${after.material.type} quantity`, old: `${number(before.percentage, 1)} T`, next: `${number(after.percentage, 1)} T` });
      }
    }
    if (activeMetrics.costPerTon !== selectedMetrics.costPerTon) rows.push({ label: "Material cost / T", old: money(activeMetrics.costPerTon), next: money(selectedMetrics.costPerTon) });
    return rows;
  }, [activeMetrics.costPerTon, activeRecipe.lines, isDraft, selectedMetrics.costPerTon, selectedRecipe.lines]);

  function mutate(action: Parameters<typeof applyBomDemoAction>[1]) {
    try {
      const result = applyBomDemoAction(data, action);
      setData(result.data);
      if (result.selectedRecipeId) setRecipeId(result.selectedRecipeId);
      setMessage(result.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update this formulation.");
    }
  }

  function createVariant() {
    mutate({ action: "duplicateVersion", recipeId: selectedRecipe.id });
    setMode("full");
  }

  function selectGrade(nextGradeId: string) {
    const nextGrade = data.grades.find((item) => item.id === nextGradeId);
    if (!nextGrade) return;
    const nextRecipe = nextGrade.recipes.find((recipe) => recipe.status === "Active") || nextGrade.recipes[0];
    setGradeId(nextGrade.id);
    setRecipeId(nextRecipe.id);
    setMode("full");
    setMessage("");
  }

  function discardDraft() {
    if (!isDraft) return;
    setData((current) => ({
      ...current,
      grades: current.grades.map((item) => item.id === grade.id
        ? { ...item, recipes: item.recipes.filter((recipe) => recipe.id !== selectedRecipe.id) }
        : item),
    }));
    setRecipeId(activeRecipe.id);
    setMessage(`${selectedRecipe.version} draft discarded.`);
  }

  return <div className="bom2-page">
    <section className="bom2-panel">
      <header className="bom2-header">
        <div>
          <h1>BOM workspace</h1>
          <p>Author and compare formulations. Approved BOMs remain immutable; every change is created as a new draft version.</p>
        </div>
      </header>

      <section className="bom2-gradebar" aria-label="Selected polymer grade">
        <div className="bom2-grade-copy">
          <label className="sr-only" htmlFor="bom-grade">Polymer grade</label>
          <select id="bom-grade" value={grade.id} onChange={(event) => selectGrade(event.target.value)}>
            {data.grades.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
          </select>
          <p>{grade.recipes.length} versions · Effective: {activeRecipe.version} · {number(targetTon)} T plan target</p>
        </div>
        <div className="bom2-grade-actions">
          <button type="button" className="bom2-btn" onClick={() => setHistoryOpen(true)}>Version history</button>
          <button type="button" className="bom2-btn bom2-btn-dark" onClick={createVariant}>Create variant <span aria-hidden="true">＋</span></button>
        </div>
      </section>

      {message && <div className="bom2-toast-inline" aria-live="polite"><Check size={14} />{message}</div>}

      <div className={`bom2-columns ${isDraft ? "has-draft" : ""}`}>
        <nav className="bom2-pane" aria-label="BOM versions">
          <h2 className="bom2-pane-label">Versions</h2>
          <div className="bom2-version-list">
            {grade.recipes.map((recipe) => {
              const recipeMetrics = metrics(recipe);
              const selected = recipe.id === selectedRecipe.id;
              return <button key={recipe.id} type="button" className={`bom2-version ${selected ? "is-selected" : ""}`} onClick={() => { setRecipeId(recipe.id); setMode("full"); }}>
                <span>
                  <strong>{recipe.version}</strong>
                  <small className={recipe.status === "Active" ? "approved" : "draft"}>{recipe.status === "Active" ? "Approved" : "Draft"}</small>
                  {recipe.status === "Active" && <em>Default</em>}
                </span>
                <b>{money(recipeMetrics.costPerTon)}</b>
              </button>;
            })}
            <button type="button" className="bom2-new-version" onClick={createVariant}><Plus size={13} /> New version</button>
          </div>
        </nav>

        <main className="bom2-pane">
          <h2 className="bom2-pane-label">Formulations</h2>
          <div className="bom2-workspace">
            <div className="bom2-modebar">
              <div className="bom2-segment">
                <button type="button" className={mode === "full" ? "is-selected" : ""} onClick={() => setMode("full")}>Full formulation</button>
                <button type="button" className={mode === "changes" ? "is-selected" : ""} disabled={!isDraft} onClick={() => setMode("changes")}>Changes only</button>
              </div>
              {isDraft && <span>{activeRecipe.version} → {selectedRecipe.version}</span>}
            </div>

            {mode === "changes" && isDraft ? <div className="bom2-changes">
              {changes.length ? changes.map((change, index) => <div key={`${change.label}-${index}`} className="bom2-change-row"><strong>{change.label}</strong><span>{change.old}</span><i>→</i><b>{change.next}</b></div>) : <p>No changes yet.</p>}
            </div> : <div className={`bom2-form-grid ${isDraft ? "is-comparing" : ""}`}>
              {isDraft && <FormulationCard
                recipe={activeRecipe}
                editable={false}
                materials={data.materials}
                costPerTon={activeMetrics.costPerTon}
                valid
                validationMessage="Formulation quantity totals 100 T"
                onMaterialChange={() => undefined}
                onQuantityChange={() => undefined}
                onDelete={() => undefined}
                onAdd={() => undefined}
                onSave={() => undefined}
                onValidate={() => undefined}
                onApprove={() => undefined}
                onDiscard={() => undefined}
              />}
              <FormulationCard
                recipe={selectedRecipe}
                editable={isDraft}
                materials={data.materials}
                costPerTon={selectedMetrics.costPerTon}
                valid={validation.valid}
                validationMessage={validation.valid ? "Formulation quantity totals 100 T" : "Formulation quantity must total 100 T"}
                onMaterialChange={(lineId, materialId, qtyPerTonKg) => mutate({ action: "updateLine", recipeId: selectedRecipe.id, lineId, materialId, qtyPerTonKg })}
                onQuantityChange={(lineId, materialId, qtyPerTonKg) => mutate({ action: "updateLine", recipeId: selectedRecipe.id, lineId, materialId, qtyPerTonKg })}
                onDelete={(lineId) => mutate({ action: "deleteLine", recipeId: selectedRecipe.id, lineId })}
                onAdd={() => {
                  const used = new Set(selectedRecipe.lines.map((line) => line.materialId));
                  const material = data.materials.find((item) => !used.has(item.id));
                  if (material) mutate({ action: "addLine", recipeId: selectedRecipe.id, materialId: material.id, qtyPerTonKg: 10 });
                }}
                onSave={() => setMessage(`${selectedRecipe.version} draft saved in this preview.`)}
                onValidate={() => setMessage(validation.valid ? "Validation passed." : validation.errors[0])}
                onApprove={() => mutate({ action: "approveVersion", recipeId: selectedRecipe.id })}
                onDiscard={discardDraft}
              />
            </div>}
          </div>
        </main>

        <aside className="bom2-pane bom2-impact-pane" aria-label="Live BOM impact">
          <h2 className="bom2-pane-label">Live impact</h2>
          <div className="bom2-impact">
            <ImpactRow label={isDraft ? "Comparison" : "Selected version"} value={isDraft ? `${activeRecipe.version} → ${selectedRecipe.version}` : selectedRecipe.version} />
            <ImpactRow label="Material cost / T" value={money(selectedMetrics.costPerTon)} />
            {isDraft && <ImpactRow label="Cost impact" value={`${selectedMetrics.costPerTon <= activeMetrics.costPerTon ? "−" : "+"}${money(Math.abs(selectedMetrics.costPerTon - activeMetrics.costPerTon))}`} tone={selectedMetrics.costPerTon <= activeMetrics.costPerTon ? "good" : "bad"} />}
            <ImpactRow label="RM availability" value={`${number(coverage, 0)}%`} tone={coverage >= 90 ? "good" : coverage >= 75 ? "warn" : "bad"} />
            <ImpactRow label="Purchase needed" value={`${number(shortfallKg / 1000, 1)} T`} tone={shortfallKg ? "warn" : "good"} />
            <ImpactRow label="Lead-time risk" value={<span className={`bom2-risk ${leadRisk.toLowerCase()}`}>{leadRisk}</span>} />
            <div className="bom2-impact-section">
              <h3>At {number(targetTon)} T production</h3>
              <ImpactRow label="Material spend" value={money(selectedMetrics.targetCost)} />
              <ImpactRow label="Gross margin" value={`${number(selectedMetrics.grossMarginPct, 1)}%`} tone={selectedMetrics.grossMarginPct >= 20 ? "good" : "warn"} />
            </div>
            {!isDraft && <button type="button" className="bom2-btn bom2-btn-dark bom2-impact-action" onClick={createVariant}>Create variant from {selectedRecipe.version}</button>}
          </div>
        </aside>
      </div>

      <section className="bom2-effective" aria-labelledby="effective-bom-heading">
        <div className="bom2-effective-head">
          <div><h2 id="effective-bom-heading">Effective BOM</h2><p>{grade.code} · {grade.name} · Effective version: {activeRecipe.version}</p></div>
          <span>Default</span>
        </div>
        <div className="bom2-effective-table-wrap"><table><thead><tr><th>Material</th><th>Qty (T)</th><th>Rate / kg</th><th>Cost / T</th></tr></thead><tbody>
          {activeRecipe.lines.map((line) => <tr key={line.id}><td>{line.material.name}</td><td>{number(line.percentage, 1)} T</td><td>{money(line.material.baseRatePerKg, 2)}</td><td>{money((line.percentage / 100) * line.material.baseRatePerKg * 1000)}</td></tr>)}
        </tbody></table></div>
      </section>
    </section>

    {historyOpen && <div className="bom2-scrim" role="presentation" onMouseDown={() => setHistoryOpen(false)}>
      <section className="bom2-modal" role="dialog" aria-modal="true" aria-labelledby="version-history-heading" onMouseDown={(event) => event.stopPropagation()}>
        <header><h2 id="version-history-heading">Version history</h2><button type="button" aria-label="Close version history" onClick={() => setHistoryOpen(false)}><X size={17} /></button></header>
        <div className="bom2-history-list">{grade.recipes.map((recipe) => <div key={recipe.id}><strong>{recipe.version}</strong><span>{recipe.status === "Active" ? "Approved · Default" : "Draft"}</span><b>{money(metrics(recipe).costPerTon)} / T</b></div>)}</div>
      </section>
    </div>}
  </div>;
}

function ImpactRow({ label, value, tone }: { label: string; value: ReactNode; tone?: "good" | "warn" | "bad" }) {
  return <div className="bom2-impact-row"><span>{label}</span><strong className={tone ? `is-${tone}` : ""}>{value}</strong></div>;
}

function FormulationCard({
  recipe,
  editable,
  materials,
  costPerTon,
  valid,
  validationMessage,
  onMaterialChange,
  onQuantityChange,
  onDelete,
  onAdd,
  onSave,
  onValidate,
  onApprove,
  onDiscard,
}: {
  recipe: BomRecipe;
  editable: boolean;
  materials: ReturnType<typeof createSeededBomWorkspace>["materials"];
  costPerTon: number;
  valid: boolean;
  validationMessage: string;
  onMaterialChange: (lineId: string, materialId: string, qtyPerTonKg: number) => void;
  onQuantityChange: (lineId: string, materialId: string, qtyPerTonKg: number) => void;
  onDelete: (lineId: string) => void;
  onAdd: () => void;
  onSave: () => void;
  onValidate: () => void;
  onApprove: () => void;
  onDiscard: () => void;
}) {
  const usedIds = new Set(recipe.lines.map((line) => line.materialId));
  return <section className="bom2-form-card">
    <header className="bom2-form-head">
      <div><h3>{recipe.version} · {recipe.status === "Active" ? "Approved" : "Draft"}</h3><p>{editable ? "Proposed formulation" : "Current effective BOM"}</p></div>
      <div><span className={`bom2-badge ${editable ? "draft" : "approved"}`}>{editable ? "Draft" : "Approved"}</span>{!editable && <span className="bom2-badge default">Default</span>}</div>
    </header>
    <div className="bom2-editor-row bom2-editor-head"><span>Material</span><span>Qty (T)</span><span>Rate / kg</span><span>Cost / T</span><span /></div>
    {recipe.lines.map((line) => <div key={line.id} className="bom2-editor-row">
      <div>{editable ? <select value={line.materialId} aria-label={`Material for line ${line.lineNo}`} onChange={(event) => onMaterialChange(line.id, event.target.value, line.qtyPerTonKg)}>
        {materials.map((material) => <option key={material.id} value={material.id} disabled={usedIds.has(material.id) && material.id !== line.materialId}>{material.name}</option>)}
      </select> : <strong>{line.material.name}</strong>}</div>
      <div>{editable ? <input type="number" min="0.1" max="100" step="0.1" aria-label={`Quantity in tons for ${line.material.name}`} defaultValue={line.percentage} onBlur={(event) => onQuantityChange(line.id, line.materialId, Number(event.currentTarget.value) * 10)} /> : number(line.percentage, 1)}</div>
      <div>{money(line.material.baseRatePerKg, 2)}</div>
      <div><strong>{money((line.percentage / 100) * line.material.baseRatePerKg * 1000)}</strong></div>
      <div>{editable && <button type="button" aria-label={`Remove ${line.material.name}`} onClick={() => onDelete(line.id)}><X size={14} /></button>}</div>
    </div>)}
    {editable && <button type="button" className="bom2-add-material" onClick={onAdd}><Plus size={13} /> Add material</button>}
    <div className={`bom2-composition ${valid ? "is-valid" : "is-invalid"}`}>{validationMessage}{valid && " ✓"}</div>
    <div className="bom2-form-summary"><span><small>Material cost / T</small><strong>{money(costPerTon)}</strong></span><span><small>Total quantity</small><strong>{number(recipe.lines.reduce((sum, line) => sum + line.percentage, 0), 1)} T</strong></span><span><small>Materials</small><strong>{recipe.lines.length}</strong></span></div>
    {editable && <div className="bom2-form-actions"><button type="button" className="bom2-btn" onClick={onSave}>Save draft</button><button type="button" className="bom2-btn" onClick={onValidate}>Validate</button><button type="button" className="bom2-btn bom2-btn-dark" disabled={!valid} onClick={onApprove}>Approve version</button><button type="button" className="bom2-btn bom2-btn-danger" onClick={onDiscard}>Discard</button></div>}
  </section>;
}
