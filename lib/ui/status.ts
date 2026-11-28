// Status-window design language (canvas A1): the app's one visual system.
// Frames are thin glowing borders in the theme primary with small corners;
// display type is Orbitron (wide, uppercase-friendly); body copy stays system.
import { Theme } from "./theme";
import { space, track } from "./tokens";

export const STATUS_FONT = {
  regular: "Orbitron_500Medium",
  bold: "Orbitron_700Bold",
  black: "Orbitron_900Black",
} as const;

/** Orbitron runs wide: display text renders at this share of its type-scale size. */
export const STATUS_FONT_SCALE = 0.86;

export const statusRadius = 6;
export const statusBorder = 1.5;
export const statusTrack = track.caps * 2;

/** "#RRGGBB" accent for frames/glows from the theme. */
export const statusAccent = (theme: Theme): string => theme.colors.primary.slice(0, 7);

/** Frame + glow for a panel/card/button outline. `strength` dims secondary frames. */
export const statusFrame = (color: string, strength: "full" | "soft" = "full") => ({
  borderWidth: statusBorder,
  borderRadius: statusRadius,
  borderColor: strength === "full" ? color : color + "66",
  backgroundColor: color + (strength === "full" ? "12" : "0A"),
  shadowColor: color,
  shadowOpacity: strength === "full" ? 0.45 : 0.2,
  shadowRadius: strength === "full" ? 12 : 8,
  shadowOffset: { width: 0, height: 0 },
});

export const statusPad = { h: space.lg, top: space.xl, bottom: space.lg } as const;
