import type {
  CatalogValidationErrors,
  CreateCategoryInput,
  CreateSkillInput,
  UpdateCategoryInput,
} from "./types";

export function normalizeCatalogName(value: string): string {
  return value.trim();
}

export function validateSkillInput(
  input: CreateSkillInput,
): CatalogValidationErrors {
  const name = normalizeCatalogName(input.name);
  if (!name) return { name: "Enter a skill name." };
  if (name.length > 100)
    return { name: "Skill names can be at most 100 characters." };
  return {};
}

export function validateCategoryInput(
  input: CreateCategoryInput | UpdateCategoryInput,
  partial = false,
): CatalogValidationErrors {
  const errors: CatalogValidationErrors = {};
  if (input.name !== undefined || !partial) {
    const name = normalizeCatalogName(input.name ?? "");
    if (name.length < 2)
      errors.name = "Category names must be at least 2 characters.";
    else if (name.length > 100)
      errors.name = "Category names can be at most 100 characters.";
  }

  if (
    input.description !== undefined &&
    input.description !== null &&
    input.description.trim().length > 500
  ) {
    errors.description = "Descriptions can be at most 500 characters.";
  }
  return errors;
}

export function validateSkillName(name: string): CatalogValidationErrors {
  return validateSkillInput({ name });
}
