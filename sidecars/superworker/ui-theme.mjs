/**
 * The host theme bridge: Antigravity's own CSS variables, mapped onto the `--dsw-*` semantic tokens
 * the standalone panel's stylesheet consumes — with the panel's home values (DSH's own theme,
 * copied verbatim for the type, corner and motion scales) as the fallbacks, so the page can never
 * come up white while the host is still handing its palette over.
 *
 * The mapping rides the host's polarity for free: every derived ink mixes the host's `--foreground`
 * into its `--background` at the same strength the home theme states, so a light host reads light
 * and a dark host reads dark without any polarity table of its own. The three state hues bind the
 * host's semantic variables where it names them (`--primary`, `--destructive`, `--warning`) and
 * fall back to the home values where it does not.
 */

/** The type, corner-shape and motion scales: DSH's own values, verbatim. */
const SCALES = `:root {
  --dsw-font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC',
    'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif;
  --dsw-font-family-brand: 'Montserrat', var(--dsw-font-family);
  --ds-font-family-code: 'SF Mono', 'JetBrains Mono', 'Fira Code', Consolas,
    'Liberation Mono', Menlo, Courier, 'PingFang SC', 'Microsoft YaHei';

  --dsw-font-l-20: 500 20px/28px var(--dsw-font-family);
  --dsw-font-base-16: 16px/24px var(--dsw-font-family);
  --dsw-font-s-14: 14px/22px var(--dsw-font-family);
  --dsw-font-s-strong-14: 500 14px/22px var(--dsw-font-family);
  --dsw-font-xs-13: 13px/20px var(--dsw-font-family);
  --dsw-font-xs-strong-13: 500 13px/20px var(--dsw-font-family);
  --dsw-font-xxs-12: 12px/18px var(--dsw-font-family);
  --dsw-font-xxs-strong-12: 500 12px/18px var(--dsw-font-family);
  --dsw-font-xxxs-11: 11px/14px var(--dsw-font-family);
  --dsw-font-xxxs-strong-11: 500 11px/14px var(--dsw-font-family);

  --dsw-radius-xs: 4px;
  --dsw-radius-sm: 8px;
  --dsw-radius-md: 12px;
  --dsw-radius-lg: 16px;
  --dsw-radius-panel: 28px;
  --ds-ease-in-out: cubic-bezier(0.4, 0, 0.2, 1);
  --ds-transition-duration: 0.2s;
  --dsw-menu-backdrop-filter: blur(40px) saturate(150%);
  --dsw-focus-ring-width: 2px;
}
`

/** The palette bridge: the host's variables, mixed at the home theme's own strengths. */
const PALETTE = `body {
  --dsw-alias-bg-base: var(--background, rgb(21, 21, 23));
  --dsw-alias-bg-layer-1: color-mix(in srgb, var(--background, rgb(21, 21, 23)) 91%, var(--foreground, rgb(249, 250, 251)));
  --dsw-alias-bg-layer-2: color-mix(in srgb, var(--background, rgb(21, 21, 23)) 84%, var(--foreground, rgb(249, 250, 251)));
  --dsw-alias-bg-layer-3: color-mix(in srgb, var(--background, rgb(21, 21, 23)) 76%, var(--foreground, rgb(249, 250, 251)));
  --dsw-alias-bg-mask-1: rgba(0, 0, 0, 0.5);
  --dsw-alias-border-l1: color-mix(in srgb, var(--foreground, rgb(249, 250, 251)) 6%, transparent);
  --dsw-alias-border-l2: color-mix(in srgb, var(--foreground, rgb(249, 250, 251)) 12%, transparent);
  --dsw-alias-border-l3: color-mix(in srgb, var(--foreground, rgb(249, 250, 251)) 16%, transparent);
  --dsw-alias-border-l4: color-mix(in srgb, var(--foreground, rgb(249, 250, 251)) 20%, transparent);
  --dsw-alias-interactive-bg-active: color-mix(in srgb, var(--foreground, rgb(249, 250, 251)) 14%, transparent);
  --dsw-alias-interactive-bg-hover: color-mix(in srgb, var(--foreground, rgb(249, 250, 251)) 8%, transparent);
  --dsw-alias-label-primary: var(--foreground, rgb(249, 250, 251));
  --dsw-alias-label-secondary: color-mix(in srgb, var(--foreground, rgb(249, 250, 251)) 72%, var(--background, rgb(21, 21, 23)));
  --dsw-alias-label-tertiary: color-mix(in srgb, var(--foreground, rgb(249, 250, 251)) 58%, var(--background, rgb(21, 21, 23)));
  --dsw-alias-label-caption: color-mix(in srgb, var(--foreground, rgb(249, 250, 251)) 45%, var(--background, rgb(21, 21, 23)));
  --dsw-alias-label-dimmed: color-mix(in srgb, var(--foreground, rgb(249, 250, 251)) 28%, var(--background, rgb(21, 21, 23)));
  --dsw-alias-link: var(--primary, rgb(122, 170, 255));
  --dsw-alias-markdown-code-block: color-mix(in srgb, var(--background, rgb(21, 21, 23)) 88%, var(--foreground, rgb(249, 250, 251)));
  --dsw-alias-scrollbar-bg-l1: color-mix(in srgb, var(--foreground, rgb(249, 250, 251)) 24%, var(--background, rgb(21, 21, 23)));
  --dsw-alias-scrollbar-hover-l1: color-mix(in srgb, var(--foreground, rgb(249, 250, 251)) 34%, var(--background, rgb(21, 21, 23)));
  --dsw-alias-state-business-primary: var(--primary, rgb(122, 170, 255));
  --dsw-alias-state-error-primary: var(--destructive, rgb(242, 90, 90));
  --dsw-alias-state-success-primary: rgb(34, 197, 94);
  --dsw-alias-state-warn-primary: var(--warning, rgb(245, 158, 11));
  --dsw-alias-toast-label: var(--background, rgb(21, 21, 23));
  --dsw-alias-tooltip-bg: color-mix(in srgb, var(--background, rgb(21, 21, 23)) 70%, var(--foreground, rgb(249, 250, 251)));
  --dsw-specific-menu: color-mix(in srgb, var(--card, var(--background, rgb(21, 21, 23))) 45%, transparent);
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l4);
  color-scheme: light dark;
}
`

/** The canvas the page shows before the panel draws, and the focus ring and scrollbar skin the theme owns. */
const SURFACE = `html,
body {
  margin: 0;
  height: 100%;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
}

#superworker-root {
  height: 100%;
}

:focus-visible {
  outline-color: var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-width: var(--dsw-focus-ring-width);
}

body,
body * {
  --dsw-elevation-stroke: 0 0 0 0.5px var(--dsw-elevation-stroke-color);
  --dsw-elevation-panel:
    var(--dsw-elevation-stroke), 0 3px 8px 0 rgba(0, 0, 0, 0.03), 0 0 16px 0 rgba(0, 0, 0, 0.02);
  --dsw-elevation-prominent:
    var(--dsw-elevation-stroke), 0 3px 8px 0 rgba(0, 0, 0, 0.04), 0 0 20px 0 rgba(0, 0, 0, 0.05);
  --dsw-elevation-soft:
    var(--dsw-elevation-stroke), 0 4px 16px 0 rgba(0, 0, 0, 0.03), 0 0 24px 0 rgba(0, 0, 0, 0.03);
}

body {
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l1);
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l1);
  --dsh-scrollbar-width: 5px;
}

@supports not selector(::-webkit-scrollbar) {
  body,
  body * {
    scrollbar-width: thin;
    scrollbar-color: var(--dsh-scrollbar-thumb) transparent;
  }
}

::-webkit-scrollbar {
  width: var(--dsh-scrollbar-width);
  height: var(--dsh-scrollbar-width);
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: var(--dsh-scrollbar-thumb);
}

::-webkit-scrollbar-thumb:hover {
  background: var(--dsh-scrollbar-thumb-hover);
}

::-webkit-scrollbar-corner {
  background: transparent;
}
`

export const THEME_STYLESHEET = `${SCALES}\n${PALETTE}\n${SURFACE}`
