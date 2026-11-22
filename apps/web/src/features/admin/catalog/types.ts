export type CatalogSkill = {
  id: string;
  name: string;
  normalizedName?: string;
};

export type CareerCategory = {
  id: string;
  name: string;
  description: string | null;
  _count?: { jobs: number };
};

export type CreateSkillInput = { name: string };
export type CreateCategoryInput = { name: string; description?: string };
export type UpdateCategoryInput = {
  name?: string;
  description?: string | null;
};

export type CatalogValidationErrors = Partial<
  Record<"name" | "description", string>
>;

export type CatalogApiError = Error & {
  status?: number;
  code?: string;
};
