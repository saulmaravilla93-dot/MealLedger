import { z } from "zod";

export const units = ["g", "kg", "lb", "oz", "mL", "L", "count"] as const;
const measures = { g: ["mass", 1], kg: ["mass", 1000], lb: ["mass", 453.59237], oz: ["mass", 28.349523125], mL: ["volume", 1], L: ["volume", 1000], count: ["count", 1] } as const;
export const money = z.number().finite().min(0).max(1e8);
export const quantity = z.number().finite().min(0.000001).max(1e8);
export const servings = z.number().int().min(1).max(1000);
export const unit = z.enum(units);
export const mode = z.enum(["personal", "business"]);
export const ingredient = z.object({
  name: z.string().trim().min(1).max(100),
  quantity, unit, package_quantity: quantity.nullable(), package_unit: unit, package_price: money.nullable(),
});
export const recipe = z.object({
  name: z.string().trim().min(1).max(100), original_servings: servings, target_servings: servings,
  budget: money.nullable(), packaging: money, labor: money, overhead: money, margin: z.number().min(0).max(99.99),
  ingredients: z.array(ingredient).min(1).max(50),
});
export type Recipe = z.infer<typeof recipe>;
export type Ingredient = z.infer<typeof ingredient>;
export type Mode = z.infer<typeof mode>;
export type Draft = Omit<Recipe, "original_servings" | "target_servings" | "packaging" | "labor" | "overhead" | "margin" | "ingredients"> & {
  original_servings: number | null; target_servings: number | null; packaging: number | null;
  labor: number | null; overhead: number | null; margin: number | null;
  ingredients: (Omit<Ingredient, "quantity"> & { quantity: number | null })[];
};

export const blankIngredient = { name: "", quantity: null, unit: "g", package_quantity: null, package_unit: "g", package_price: null } as const;
export const emptyRecipe: Draft = { name: "", original_servings: 4, target_servings: 4, budget: null, packaging: 0, labor: 0, overhead: 0, margin: 30, ingredients: [blankIngredient] };
export const sample: Recipe = { ...emptyRecipe, name: "Chicken & rice", original_servings: 4, target_servings: 4, budget: 25, packaging: 2, labor: 8, overhead: 2, margin: 30, ingredients: [
  { name: "Chicken thighs", quantity: 600, unit: "g", package_quantity: 1, package_unit: "kg", package_price: 9.49 },
  { name: "Long-grain rice", quantity: 300, unit: "g", package_quantity: 2, package_unit: "lb", package_price: 3.79 },
  { name: "Chicken stock", quantity: 500, unit: "mL", package_quantity: 1, package_unit: "L", package_price: 2.99 },
  { name: "Lemons", quantity: 2, unit: "count", package_quantity: 3, package_unit: "count", package_price: 2.49 },
] };

export function calculate(draft: Draft, activeMode: Mode) {
  const scale = servings.safeParse(draft.target_servings).success && servings.safeParse(draft.original_servings).success
    ? draft.target_servings! / draft.original_servings! : null;
  const rows = draft.ingredients.map((item) => {
    const scaled = scale !== null && quantity.safeParse(item.quantity).success ? item.quantity! * scale : null;
    const [kind, factor] = measures[item.unit];
    const [packageKind, packageFactor] = measures[item.package_unit];
    const issue = !item.name.trim() ? "Enter an ingredient name." : scaled === null ? "Enter valid servings and quantity."
      : !quantity.safeParse(item.package_quantity).success ? "Enter a positive package size."
      : kind !== packageKind ? "Choose compatible units." : !money.safeParse(item.package_price).success ? "Enter a package price." : null;
    if (issue || scaled === null) return { scaled, issue, packages: null, consumed: null, shopping: null };
    const ratio = scaled * factor / (item.package_quantity! * packageFactor);
    const nearest = Math.round(ratio);
    const packages = nearest > 0 && Math.abs(ratio - nearest) <= 4 * Number.EPSILON * ratio ? nearest : Math.ceil(ratio);
    return { scaled, issue, packages, consumed: ratio * item.package_price!, shopping: packages * item.package_price! };
  });
  const complete = rows.length > 0 && rows.every(row => row.consumed !== null);
  const consumed = complete ? rows.reduce((sum, row) => sum + row.consumed!, 0) : null;
  const shopping = complete ? rows.reduce((sum, row) => sum + row.shopping!, 0) : null;
  const extras = [draft.packaging, draft.labor, draft.overhead];
  const total = consumed === null ? null : activeMode === "personal" ? consumed
    : extras.every(value => money.safeParse(value).success) ? consumed + draft.packaging! + draft.labor! + draft.overhead! : null;
  const perServing = total !== null && scale !== null ? total / draft.target_servings! : null;
  const price = activeMode === "business" && total !== null && z.number().min(0).max(99.99).safeParse(draft.margin).success
    ? total / (1 - draft.margin! / 100) : null;
  const revenue = price === null || draft.target_servings === null ? null : Math.ceil(price / draft.target_servings * 100) * draft.target_servings / 100;
  return { rows, consumed, shopping, total, perServing, price, revenue,
    profit: revenue !== null && total !== null ? revenue - total : null,
    budgetLeft: shopping !== null && money.safeParse(draft.budget).success ? draft.budget! - shopping : null };
}
