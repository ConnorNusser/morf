import { ThemeLevel } from "@/types";

export { ThemeLevel };

/** The themes people can pick. Other ThemeLevel ids are retired (see resolveTheme). */
export type ActiveTheme = "beginner" | "intermediate" | "advanced" | "elite" | "god";

export interface ThemeFonts {
  regular: string;
  medium: string;
  semiBold: string;
  bold: string;
}

/** Where the theme's light falls (components/ui/ScreenBackground). */
export type Backdrop = "flat" | "horizon" | "overhead" | "corner" | "crossed";
type Point = { x: number; y: number };
/** Gradient directions per backdrop. Shape, not just hue, sets themes apart. */
export const BACKDROP_LIGHT: Record<Backdrop, { start: Point; end: Point }[]> = {
  flat: [],
  horizon: [{ start: { x: 0.5, y: 1 }, end: { x: 0.5, y: 0.35 } }],
  overhead: [{ start: { x: 0.5, y: 0 }, end: { x: 0.5, y: 0.6 } }],
  corner: [{ start: { x: 1, y: 0 }, end: { x: 0.2, y: 0.55 } }],
  crossed: [
    { start: { x: 0, y: 0 }, end: { x: 0.7, y: 0.45 } },
    { start: { x: 1, y: 1 }, end: { x: 0.3, y: 0.55 } },
  ],
};

/** Particle motion on the workout-complete screen. */
export type RewardEffect = "embers" | "leaves" | "rain" | "stars" | "confetti";

export interface Theme {
  name: ActiveTheme;
  colors: {
    background: string;
    text: string;
    primary: string;
    secondary: string;
    accent: string;
    surface: string;
    border: string;
  };
  fonts: ThemeFonts;
  borderRadius: number;
  backdrop: Backdrop;
  /** Ionicons glyph that stands for the theme. */
  emblem: "flame" | "leaf" | "water" | "moon" | "trophy";
  reward: RewardEffect;
}

const fonts: ThemeFonts = {
  regular: "Raleway_400Regular",
  medium: "Raleway_500Medium",
  semiBold: "Raleway_600SemiBold",
  bold: "Raleway_700Bold",
};

// One theme per strength tier you can reach. Grounds and text stay neutral; the
// primary is for actions. Backdrop, emblem and reward effect set themes apart.
export const themes: Record<ActiveTheme, Theme> = {
  // Ember: everyone starts here.
  beginner: {
    name: "beginner",
    colors: {
      background: "#0F0F11",
      text: "#F4F4F5",
      primary: "#FF8A5C",
      secondary: "#1C1C1F",
      accent: "#FFC56B",
      surface: "#1C1C1F",
      border: "#2C2C31",
    },
    fonts,
    borderRadius: 16,
    backdrop: "flat",
    emblem: "flame",
    reward: "embers",
  },
  // Grove: C tier. Light rises from the bottom.
  intermediate: {
    name: "intermediate",
    colors: {
      background: "#0C100E",
      text: "#F4F4F5",
      primary: "#5FD394",
      secondary: "#191D1B",
      accent: "#2E8B57",
      surface: "#191D1B",
      border: "#29302C",
    },
    fonts,
    borderRadius: 16,
    backdrop: "horizon",
    emblem: "leaf",
    reward: "leaves",
  },
  // Tide: B tier. Light falls from above.
  advanced: {
    name: "advanced",
    colors: {
      background: "#0B0E14",
      text: "#F4F4F5",
      primary: "#7C9CFF",
      secondary: "#181B22",
      accent: "#3558C0",
      surface: "#181B22",
      border: "#282D38",
    },
    fonts,
    borderRadius: 16,
    backdrop: "overhead",
    emblem: "water",
    reward: "rain",
  },
  // Nocturne: A tier. Moonlight from the corner.
  elite: {
    name: "elite",
    colors: {
      background: "#100D14",
      text: "#F4F4F5",
      primary: "#D08BFF",
      secondary: "#1D1A22",
      accent: "#9932CC",
      surface: "#1D1A22",
      border: "#302A38",
    },
    fonts,
    borderRadius: 16,
    backdrop: "corner",
    emblem: "moon",
    reward: "stars",
  },
  // Champion: S tier. True black, two spotlights.
  god: {
    name: "god",
    colors: {
      background: "#000000",
      text: "#F4F4F5",
      primary: "#FFD54A",
      secondary: "#141414",
      accent: "#FFE45C",
      surface: "#141414",
      border: "#2A2A2A",
    },
    fonts,
    borderRadius: 16,
    backdrop: "crossed",
    emblem: "trophy",
    reward: "confetti",
  },
};

/** Maps any stored id to a live theme; retired ones fall back to Ember. */
export const resolveTheme = (id: string | null | undefined): ActiveTheme =>
  id && Object.prototype.hasOwnProperty.call(themes, id) ? (id as ActiveTheme) : "beginner";
