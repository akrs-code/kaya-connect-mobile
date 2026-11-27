export const CAMPUS_ZONES = [
  "MSU Main Campus - Dorms/Halls",
  "MSU Commercial Center",
  "Marawi City Central",
  "Outskirts / Neighboring Barangay",
] as const;

export const CUSTOM_CAMPUS_ZONE = "Custom";

export function normalizeCampusZone(zone: string) {
  return zone.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Stored areas are normalized for matching; display them as readable sentences. */
export function formatCampusZone(zone?: string | null) {
  const text = zone?.trim();
  if (!text) return "On campus";
  const sentence = text.toLocaleLowerCase().replace(/^./, (letter) => letter.toLocaleUpperCase());
  return sentence.replace(/^Msu\b/, "MSU").replace(/\bMarawi\b/i, "Marawi");
}
