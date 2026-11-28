import type { FoodItem } from "./types";

export function mealTotals(items: FoodItem[]) {
  return {
    protein_g: Math.round(items.reduce((s, i) => s + (Number(i.protein_g) || 0), 0) * 10) / 10,
    kcal: Math.round(items.reduce((s, i) => s + (Number(i.kcal) || 0), 0)),
  };
}
