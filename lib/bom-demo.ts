export type BomMaterial = {
  id: string;
  code: string;
  name: string;
  type: string;
  baseRatePerKg: number;
  unit: string;
  leadTimeDays: number;
};

export type BomRecipeLine = {
  id: string;
  materialId: string;
  lineNo: number;
  qtyPerTonKg: number;
  percentage: number;
  notes?: string | null;
  material: BomMaterial;
};

export type BomRecipe = {
  id: string;
  code: string;
  name: string;
  version: string;
  effectiveDate: string;
  status: string;
  notes?: string | null;
  lines: BomRecipeLine[];
};

export type BomGrade = {
  id: string;
  code: string;
  name: string;
  category: string;
  productFamily: string;
  colorName: string;
  sellingPricePerKg: number;
  recipes: BomRecipe[];
};

export type BomWorkspaceData = {
  grades: BomGrade[];
  materials: BomMaterial[];
  rawInventoryByMaterial: Record<string, number>;
  plan: null | { id: string; month: string; name: string; status: string };
  targetTonByGrade: Record<string, number>;
};

export type BomDemoAction =
  | { action: "createVersion"; gradeId: string }
  | { action: "duplicateVersion"; recipeId: string }
  | { action: "updateLine"; recipeId: string; lineId: string; materialId: string; qtyPerTonKg: number }
  | { action: "addLine"; recipeId: string; materialId: string; qtyPerTonKg: number }
  | { action: "deleteLine"; recipeId: string; lineId: string }
  | { action: "approveVersion"; recipeId: string };

export type BomDemoMutationResult = {
  data: BomWorkspaceData;
  message: string;
  selectedRecipeId?: string;
};

function makeMaterial(
  id: string,
  code: string,
  name: string,
  type: string,
  baseRatePerKg: number,
  leadTimeDays: number,
): BomMaterial {
  return { id, code, name, type, baseRatePerKg, leadTimeDays, unit: "kg" };
}

export function createSeededBomWorkspace(): BomWorkspaceData {
  const materials = [
    makeMaterial("rm-1", "RM-001", "Reliance PP Homopolymer", "Base resin", 95, 7),
    makeMaterial("rm-2", "RM-002", "IOCL PP Homopolymer", "Base resin", 93.5, 10),
    makeMaterial("rm-3", "RM-003", "HPCL Random Copolymer", "Base resin", 102, 12),
    makeMaterial("rm-4", "RM-004", "Impact Copolymer PP", "Base resin", 98, 8),
    makeMaterial("rm-5", "RM-005", "Talc Powder", "Filler", 18, 5),
    makeMaterial("rm-6", "RM-006", "Calcium Carbonate", "Filler", 12, 5),
    makeMaterial("rm-7", "RM-007", "UV Stabilizer Masterbatch", "Additive", 185, 3),
    makeMaterial("rm-8", "RM-008", "Antioxidant Masterbatch", "Additive", 160, 3),
    makeMaterial("rm-9", "RM-009", "Reprocessed PP Regrind", "Recycled resin", 62, 2),
    makeMaterial("rm-10", "RM-010", "Black Masterbatch", "Colour", 120, 3),
    makeMaterial("rm-11", "RM-011", "Processing Aid", "Additive", 210, 5),
  ];
  const materialById = new Map(materials.map((material) => [material.id, material]));

  function recipe(
    gradeCode: string,
    version: string,
    status: "Active" | "Draft",
    notes: string,
    formula: Array<[string, number, string]>,
  ): BomRecipe {
    const recipeId = `${gradeCode.toLowerCase()}-${version.toLowerCase()}`;
    return {
      id: recipeId,
      code: `R-${gradeCode}-${version.slice(1).padStart(3, "0")}`,
      name: `${gradeCode} ${version} formulation`,
      version,
      effectiveDate: status === "Active" ? "2026-08-01T00:00:00.000Z" : "2026-08-14T00:00:00.000Z",
      status,
      notes,
      lines: formula.map(([materialId, qtyPerTonKg, lineNotes], index) => ({
        id: `${recipeId}-line-${index + 1}`,
        materialId,
        lineNo: index + 1,
        qtyPerTonKg,
        percentage: qtyPerTonKg / 10,
        notes: lineNotes,
        material: materialById.get(materialId)!,
      })),
    };
  }

  const grades: BomGrade[] = [
    {
      id: "grade-g1", code: "G1", name: "General Purpose Injection", category: "Injection molding", productFamily: "PP Homopolymer", colorName: "Natural", sellingPricePerKg: 120,
      recipes: [
        recipe("G1", "V1", "Active", "Prime virgin baseline", [["rm-1", 960, "Base resin"], ["rm-8", 25, "Thermal stability"], ["rm-11", 15, "Cycle-time aid"]]),
        recipe("G1", "V2", "Draft", "12% regrind cost-down", [["rm-2", 850, "Base resin"], ["rm-9", 120, "Recycled blend"], ["rm-8", 20, "Thermal stability"], ["rm-11", 10, "Processing aid"]]),
        recipe("G1", "V3", "Draft", "20% talc value formulation", [["rm-1", 740, "Base resin"], ["rm-5", 200, "Talc filler"], ["rm-10", 30, "Colour"], ["rm-8", 20, "Stabilizer"], ["rm-11", 10, "Processing aid"]]),
      ],
    },
    {
      id: "grade-g2", code: "G2", name: "Film Grade", category: "Flexible packaging", productFamily: "PP Homopolymer", colorName: "Clear", sellingPricePerKg: 128,
      recipes: [
        recipe("G2", "V1", "Active", "High-clarity film baseline", [["rm-1", 950, "Film base"], ["rm-8", 30, "Stabilizer"], ["rm-11", 20, "Processing aid"]]),
        recipe("G2", "V2", "Draft", "Lower-cost resin blend", [["rm-2", 900, "Film base"], ["rm-9", 70, "Controlled regrind"], ["rm-8", 20, "Stabilizer"], ["rm-11", 10, "Processing aid"]]),
      ],
    },
    {
      id: "grade-g3", code: "G3", name: "Fiber / Textile Grade", category: "Non-woven fiber", productFamily: "High MFR PP", colorName: "Natural", sellingPricePerKg: 132,
      recipes: [
        recipe("G3", "V1", "Active", "High-flow textile baseline", [["rm-2", 965, "High-flow base"], ["rm-11", 20, "Melt-flow aid"], ["rm-8", 15, "Stabilizer"]]),
        recipe("G3", "V2", "Draft", "Prime resin performance option", [["rm-1", 970, "Prime base"], ["rm-11", 20, "Melt-flow aid"], ["rm-8", 10, "Stabilizer"]]),
      ],
    },
    {
      id: "grade-g5", code: "G5", name: "Talc Filled Automotive", category: "Automotive compound", productFamily: "PP Compound", colorName: "Black", sellingPricePerKg: 138,
      recipes: [
        recipe("G5", "V1", "Active", "20% talc production standard", [["rm-4", 740, "Impact base"], ["rm-5", 200, "Talc filler"], ["rm-10", 30, "Colour"], ["rm-8", 20, "Stabilizer"], ["rm-11", 10, "Processing aid"]]),
        recipe("G5", "V2", "Draft", "Hybrid mineral cost-down", [["rm-4", 750, "Impact base"], ["rm-5", 100, "Talc filler"], ["rm-6", 100, "Calcium carbonate"], ["rm-10", 30, "Colour"], ["rm-8", 20, "Stabilizer"]]),
      ],
    },
  ];

  return {
    grades,
    materials,
    rawInventoryByMaterial: {
      "rm-1": 24_000, "rm-2": 18_500, "rm-3": 7_200, "rm-4": 13_000,
      "rm-5": 5_500, "rm-6": 9_000, "rm-7": 2_400, "rm-8": 3_100,
      "rm-9": 4_800, "rm-10": 2_300, "rm-11": 1_900,
    },
    plan: { id: "plan-aug-2026", month: "2026-08", name: "August Master Plan", status: "FROZEN" },
    targetTonByGrade: {
      "grade-g1": 35,
      "grade-g2": 18,
      "grade-g3": 18,
      "grade-g5": 12,
    },
  };
}

export function applyBomDemoAction(
  data: BomWorkspaceData,
  action: BomDemoAction,
): BomDemoMutationResult {
  const materialById = new Map(data.materials.map((material) => [material.id, material]));
  const findRecipe = (recipeId: string) => {
    for (const grade of data.grades) {
      const recipe = grade.recipes.find((item) => item.id === recipeId);
      if (recipe) return { grade, recipe };
    }
    throw new Error("The selected BOM version is no longer available.");
  };
  const updateGrade = (gradeId: string, update: (grade: BomGrade) => BomGrade) => ({
    ...data,
    grades: data.grades.map((grade) => grade.id === gradeId ? update(grade) : grade),
  });

  if (action.action === "createVersion") {
    const grade = data.grades.find((item) => item.id === action.gradeId);
    if (!grade) throw new Error("The selected grade is unavailable.");
    const next = getNextBomVersion(grade.recipes.map((recipe) => recipe.version));
    const id = `${grade.code.toLowerCase()}-${next.version.toLowerCase()}-demo`;
    const recipe: BomRecipe = {
      id,
      code: `R-${grade.code}-${String(next.sequence).padStart(3, "0")}`,
      name: `${grade.code} ${next.version} formulation`,
      version: next.version,
      effectiveDate: new Date().toISOString(),
      status: "Draft",
      notes: "New seeded formulation",
      lines: [],
    };
    return {
      data: updateGrade(grade.id, (item) => ({ ...item, recipes: [recipe, ...item.recipes] })),
      selectedRecipeId: id,
      message: "New draft version created.",
    };
  }

  const { grade, recipe } = findRecipe(action.recipeId);

  if (action.action === "duplicateVersion") {
    const next = getNextBomVersion(grade.recipes.map((item) => item.version));
    const id = `${grade.code.toLowerCase()}-${next.version.toLowerCase()}-demo`;
    const duplicate: BomRecipe = {
      ...recipe,
      id,
      code: `R-${grade.code}-${String(next.sequence).padStart(3, "0")}`,
      name: `${grade.code} ${next.version} formulation`,
      version: next.version,
      effectiveDate: new Date().toISOString(),
      status: "Draft",
      notes: `Duplicated from ${recipe.version}`,
      lines: recipe.lines.map((line, index) => ({
        ...line,
        id: `${id}-line-${index + 1}`,
        lineNo: index + 1,
      })),
    };
    return {
      data: updateGrade(grade.id, (item) => ({ ...item, recipes: [duplicate, ...item.recipes] })),
      selectedRecipeId: id,
      message: `${next.version} created from ${recipe.version}.`,
    };
  }

  if (action.action === "approveVersion") {
    const validation = validateBomForApproval(recipe.lines);
    if (!validation.valid) throw new Error(validation.errors[0]);
    return {
      data: updateGrade(grade.id, (item) => ({
        ...item,
        recipes: item.recipes.map((candidate) => ({
          ...candidate,
          status: candidate.id === recipe.id ? "Active" : "Draft",
        })),
      })),
      selectedRecipeId: recipe.id,
      message: `${recipe.version} is now the approved baseline in this preview.`,
    };
  }

  if (recipe.status === "Active") throw new Error("Duplicate the approved baseline before editing it.");

  if (action.action === "deleteLine") {
    return {
      data: updateGrade(grade.id, (item) => ({
        ...item,
        recipes: item.recipes.map((candidate) => candidate.id === recipe.id
          ? { ...candidate, lines: candidate.lines.filter((line) => line.id !== action.lineId).map((line, index) => ({ ...line, lineNo: index + 1 })) }
          : candidate),
      })),
      selectedRecipeId: recipe.id,
      message: "Material row removed.",
    };
  }

  const material = materialById.get(action.materialId);
  if (!material) throw new Error("The selected material is unavailable.");
  const duplicateMaterial = recipe.lines.some((line) => line.materialId === action.materialId
    && (action.action !== "updateLine" || line.id !== action.lineId));
  if (duplicateMaterial) throw new Error("Each material can appear only once in a BOM version.");
  const qtyPerTonKg = Math.max(0.01, Math.min(1000, Number(action.qtyPerTonKg)));

  if (action.action === "addLine") {
    const line: BomRecipeLine = {
      id: `${recipe.id}-line-${recipe.lines.length + 1}-${action.materialId}`,
      materialId: material.id,
      lineNo: recipe.lines.length + 1,
      qtyPerTonKg,
      percentage: qtyPerTonKg / 10,
      material,
    };
    return {
      data: updateGrade(grade.id, (item) => ({
        ...item,
        recipes: item.recipes.map((candidate) => candidate.id === recipe.id ? { ...candidate, lines: [...candidate.lines, line] } : candidate),
      })),
      selectedRecipeId: recipe.id,
      message: `${material.code} added to ${recipe.version}.`,
    };
  }

  return {
    data: updateGrade(grade.id, (item) => ({
      ...item,
      recipes: item.recipes.map((candidate) => candidate.id === recipe.id ? {
        ...candidate,
        lines: candidate.lines.map((line) => line.id === action.lineId ? {
          ...line,
          materialId: material.id,
          material,
          qtyPerTonKg,
          percentage: qtyPerTonKg / 10,
        } : line),
      } : candidate),
    })),
    selectedRecipeId: recipe.id,
    message: "BOM row updated.",
  };
}
import { getNextBomVersion, validateBomForApproval } from "./bom";
