export const DEVICE_TYPES = ['laptop', 'tablet', 'mobile'] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export const PRODUCT_TYPES = [
  'PRIVACY',
  'SCREEN_PROTECTOR',
  'MATTE',
  'GLOSSY',
  'BLUE_LIGHT',
  'CLEAR',
] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export const ASPECT_RATIOS = ['16:9', '16:10', '3:2', '4:3', '21:9'] as const;
export type AspectRatio = (typeof ASPECT_RATIOS)[number];

export const FINISH_TYPES = ['Matte', 'Glossy'] as const;
export type FinishType = (typeof FINISH_TYPES)[number];

/**
 * Editable synonym groups (§3.5). Each array contains equivalent search terms.
 */
export const SYNONYM_GROUPS: string[][] = [
  ['privacy screen', 'privacy filter', 'anti spy', 'anti-spy', 'privacy'],
  ['matte', 'anti glare', 'anti-glare', 'antiglare'],
  ['glossy', 'clear', 'hd clear', 'crystal clear'],
  ['screen guard', 'screen protector', 'protector', 'guard', 'film'],
  ['macbook', 'mac book', 'mac'],
  ['blue light', 'anti blue', 'anti-blue', 'uv protection'],
];

export function deriveIsPrivacy(productType?: string | null): boolean {
  return (
    String(productType || '')
      .trim()
      .toUpperCase() === 'PRIVACY'
  );
}

export function normalizeModelNumber(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[\s\-_]+/g, '');
}

export function parseScreenSize(sizeStr?: string | number | null): number | undefined {
  if (typeof sizeStr === 'number' && Number.isFinite(sizeStr) && sizeStr > 0) {
    return sizeStr;
  }
  const match = String(sizeStr || '').match(/(\d+(?:\.\d+)?)/);
  if (!match) return undefined;
  const num = Number(match[1]);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}
