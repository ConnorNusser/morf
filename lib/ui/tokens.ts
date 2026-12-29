import { Theme } from "./theme";

// Shared formatting tokens. Typography roles live in lib/ui/typography.ts.

// Ink: text-emphasis ramp — one base color (theme text) at named strengths.
export const ALPHA = {
  secondary: "C2", // 76%
  muted: "A3", // 64%
  faint: "94", // 58%: the floor for readable text (4.5:1 on cards)
  ghost: "26", // 15%
  hairline: "14", // 8%
} as const;

export type AlphaStep = keyof typeof ALPHA;
export type InkTone = "primary" | AlphaStep;

export const withAlpha = (color: string, step: AlphaStep): string =>
  color + ALPHA[step];

// Blend two "#RRGGBB" colors (t = share of b).
export const mixHex = (a: string, b: string, t: number): string => {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2]
    .map((i) => Math.round(p(a, i) * (1 - t) + p(b, i) * t).toString(16).padStart(2, "0"))
    .join("").toUpperCase();
};

// Text is neutral in every theme: color is for actions and strength ranks.
export const inkColor = (theme: Theme, tone: InkTone): string =>
  tone === "primary" ? theme.colors.text : withAlpha(theme.colors.text.slice(0, 7), tone);

export interface Ink {
  primary: string;
  secondary: string;
  muted: string;
  faint: string;
  ghost: string;
  hairline: string;
}

export const inkRamp = (theme: Theme): Ink => ({
  primary: theme.colors.text,
  secondary: inkColor(theme, "secondary"),
  muted: inkColor(theme, "muted"),
  faint: inkColor(theme, "faint"),
  ghost: inkColor(theme, "ghost"),
  hairline: inkColor(theme, "hairline"),
});

// 12% wash of an accent color — for tier badges, delta pills, tinted chips.
export const tint = (color: string): string => color + "1F";

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  section: 24,
} as const;

// Shape roles. Corner radii come from the element's role.
export const radius = {
  badge: 6, // micro badges: tier tags, delta pills, COUNT chips
  control: 12, // search bars, chips, small buttons
  card: 16,
  pill: 999,
} as const;

// Horizontal gutter shared by every tab screen.
export const screenGutter = 20;

// Bottom over-scroll under the floating tab bar.
export const scrollBottom = 120;

// Interior padding for "hero panel" surfaces (History hub, Career); everything
// else uses space.lg — the one named exception.
export const panelPad = 18;

export const track = {
  caps: 1, // uppercase micro-labels (SectionLabel)
  display: -0.5, // large display numbers (statHero and up)
} as const;

// Semantic accents, theme-independent by design.
export const trend = {
  up: "#00C85C",
  down: "#FF6B6B",
} as const;

export const danger = "#FF3B30";

// XP / account-level accent (lime) — every level ring, XP bar and "+N XP".
// Theme-independent like `trend`; the one place this hex lives.
// XP/level accent on the always-dark workout-complete screen. Neutral on purpose:
// strength tiers own hue app-wide; level/rank read as ink + the crest's metal.
export const xpAccent = "#F2F2F2";

// Shared clock for the History-tab strength animations (Overall Strength bar,
// Main Lift Total ladder + both count-ups) so they all land together.
export const STRENGTH_ANIM_MS = 1200;
