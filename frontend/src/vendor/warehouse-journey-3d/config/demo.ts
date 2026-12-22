/** Branding for the embedded scene (SupplyTrace). Originally read NEXT_PUBLIC_BRAND_NAME in the upstream Next.js app. */
export const BRAND_NAME = "SupplyTrace";
export const BRAND_WORDMARK = BRAND_NAME.toUpperCase();
export const BRAND_INITIAL = Array.from(BRAND_NAME)[0]?.toUpperCase() || "S";

/** Keep longer wordmarks within the existing miniature sign dimensions. */
export function brandFontSize(baseSize: number, maxCharacters = 10) {
  return baseSize * Math.min(1, maxCharacters / Array.from(BRAND_WORDMARK).length);
}
