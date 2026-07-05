/**
 * Converts an organization name into a URL-friendly slug.
 *
 * This helper performs only string normalization.
 * Slug uniqueness must be validated by the service layer before persisting
 * data because it requires a database lookup.
 */
export function generateSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");
}