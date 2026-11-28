import { Opportunity } from "@/api/types";

export function getOpportunityCategoryLabel(opportunity: Opportunity): string {
  const category =
    typeof opportunity.category === "object"
      ? opportunity.category.name
      : opportunity.category;
  return category === "Other" && opportunity.customCategory?.trim()
    ? opportunity.customCategory.trim()
    : category;
}
