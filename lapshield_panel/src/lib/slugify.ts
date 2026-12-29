/**
 * Convert a human-readable name/title into a URL-safe lowercase hyphenated slug.
 */
export function slugify(input: string, maxLength = 200): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/, '');
}
