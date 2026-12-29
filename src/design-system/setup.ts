// Global setup for the design system: framework CSS, icon loading, theme.
// Imported once by the dashboard entry (via DesignSystemProvider).
import "@blueprintjs/core/lib/css/blueprint.css";
import "@blueprintjs/select/lib/css/blueprint-select.css";
import { Classes, FocusStyleManager } from "@blueprintjs/core";
import { Icons } from "@blueprintjs/icons";

// The default loader imports each icon by a computed path, which Bun's
// bundler can't follow. Load every path from one static module instead.
Icons.setLoaderOptions({ loader: "all" });

FocusStyleManager.onlyShowFocusOnTabs();

// Dark only. On <body> so overlays rendered in portals are dark too.
document.body.classList.add(Classes.DARK);
