/**
 * Filing tax-year helpers.
 * During calendar year Y, tax preparation focuses on filing year Y - 1
 * (e.g., in 2026 returns being prepared and organizers are for TY 2025).
 */
export function getDefaultTaxYear() {
  return new Date().getFullYear() - 1;
}

/**
 * Supported 3-year tax filing window ending at the current filing year
 * (most recent filing year first, e.g. [2025, 2024, 2023]).
 */
export function getSupportedTaxYears(extraYears = []) {
  const latest = getDefaultTaxYear();
  const base = [latest, latest - 1, latest - 2];
  const merged = new Set(base);
  for (const y of extraYears) {
    const parsed = Number(y);
    if (Number.isInteger(parsed) && parsed >= 2000 && parsed <= latest + 1) {
      merged.add(parsed);
    }
  }
  return Array.from(merged).sort((a, b) => b - a);
}
