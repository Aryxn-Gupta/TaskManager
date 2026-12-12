export const ALLOWED_TASK_TYPES = ["Bug", "Improvement", "Feature"];
export const ALLOWED_TASK_PRIORITIES = ["Low", "Medium", "High"];
export const ALLOWED_TASK_STATUSES = ["Pending", "Completed", "Overdue"];
export const ALLOWED_SORT_FIELDS = [
  "createdAt",
  "priority",
  "status",
  "startDate",
  "endDate"
];

/**
 * Basic email format validation.
 * @param {unknown} value
 */
export function isValidEmail(value) {
  if (typeof value !== "string") return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/**
 * Parses a positive integer ID or returns null when invalid.
 * @param {unknown} value
 */
export function parsePositiveInt(value) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

/**
 * Parses an optional date string into a Date or returns null if empty,
 * or "INVALID" if malformed.
 * @param {unknown} value
 */
export function parseOptionalDate(value) {
  if (value === undefined || value === null || value === "") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "INVALID";
  return date;
}

/**
 * Trims a string value; returns empty string for non-strings.
 * @param {unknown} value
 */
export function sanitizeString(value) {
  return typeof value === "string" ? value.trim() : "";
}
