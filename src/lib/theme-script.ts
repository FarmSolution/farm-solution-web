export const THEME_KEY = "theme";
export const LIGHT_QUERY = "(prefers-color-scheme: light)";

/**
 * Runs in <head> before the first paint, so a stored or system theme never flashes the other one.
 * Keep it in step with `resolve` in theme.ts.
 */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem("${THEME_KEY}");document.documentElement.dataset.theme=p==="light"||p==="dark"?p:matchMedia("${LIGHT_QUERY}").matches?"light":"dark"}catch(e){}})()`;
