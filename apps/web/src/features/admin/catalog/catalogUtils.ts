import type { CareerCategory } from "./types";

export function filterCategories(
  categories: CareerCategory[],
  query: string,
): CareerCategory[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return categories;
  return categories.filter((category) =>
    `${category.name} ${category.description ?? ""}`
      .toLocaleLowerCase()
      .includes(normalizedQuery),
  );
}
