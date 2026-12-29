// Surface and display-type language. Everyday screens are calm: neutral filled
// cards, system type, no frames or glow. The game styling (glowing frame,
// Orbitron) is reserved for earned moments: PRs, rank-ups, workout complete.
import { Theme } from "./theme";
import { radius, space } from "./tokens";

/** Display face. Only for the strength rank letter and reward moments. */
export const STATUS_FONT = {
  regular: "Orbitron_500Medium",
  bold: "Orbitron_700Bold",
  black: "Orbitron_900Black",
} as const;

/** Orbitron runs wide: display text renders at this share of its type-scale size. */
export const STATUS_FONT_SCALE = 0.86;

/** "#RRGGBB" accent from the theme. For actions and selected states only. */
export const statusAccent = (theme: Theme): string => theme.colors.primary.slice(0, 7);

/** Neutral fills that sit on the theme background (every theme is dark). */
export const surface = {
  card: "#FFFFFF0F",
  /** Controls and nested blocks on top of a card. */
  raised: "#FFFFFF1A",
} as const;

/** The one card shape. */
export const cardSurface = { backgroundColor: surface.card, borderRadius: radius.card } as const;

export const cardPad = space.lg;

/** Glowing frame. Reward moments only. */
export const rewardFrame = (color: string) => ({
  borderWidth: 1.5,
  borderRadius: radius.card,
  borderColor: color,
  backgroundColor: color + "14",
  shadowColor: color,
  shadowOpacity: 0.3,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 0 },
});
