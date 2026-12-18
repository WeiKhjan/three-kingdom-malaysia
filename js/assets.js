// Where each data file and asset is served from. The published build (scripts/build_site.mjs) fills MAP with
// content-hashed names that browsers may keep for a year; in development it stays empty and every file is
// fetched by its own name. Paths are from the site root, so the game runs at /, /en/, /ms/, /zh/ or /ta/.
const MAP = /*__TN_ASSETS__*/{};
export const asset = (p) => MAP[p] || `/${p}`;
