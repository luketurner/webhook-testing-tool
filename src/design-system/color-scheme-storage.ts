/**
 * localStorage key for the user's color scheme setting. Mantine's
 * `localStorageColorSchemeManager` writes it (see provider.tsx), and the
 * no-flash script in `src/dashboard/index.html` reads it before React mounts,
 * so the page never paints in the wrong scheme first. That script mirrors
 * Mantine's `ColorSchemeScript`, which can't be used in a static HTML file;
 * `src/dashboard/color-scheme-script.spec.ts` tests it.
 */
export const COLOR_SCHEME_STORAGE_KEY = "mantine-color-scheme-value";
