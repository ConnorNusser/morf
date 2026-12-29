import { ThemeLevel } from "@/types";

export { ThemeLevel };

/** The themes people can pick. Other ThemeLevel ids are retired (see resolveTheme). */
export type ActiveTheme = "dark" | "beginner" | "intermediate" | "advanced" | "elite" | "god";

export interface ThemeFonts {
  regular: string;
  medium: string;
  semiBold: string;
  bold: string;
}

/** One soft light on the theme's ground. x and y are shares of the screen, r a share of its width. */
export interface Glow {
  color: string;
  x: number;
  y: number;
  r: number;
  opacity: number;
}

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
  /** Two hues lighting the ground (components/ui/ThemeLight). Placement, not just hue, sets themes apart. */
  light: Glow[];
  /** Ionicons glyph that stands for the theme. */
  emblem: "contrast" | "flame" | "leaf" | "water" | "moon" | "trophy";
  reward: RewardEffect;
}

const fonts: ThemeFonts = {
  regular: "Raleway_400Regular",
  medium: "Raleway_500Medium",
  semiBold: "Raleway_600SemiBold",
  bold: "Raleway_700Bold",
};

// Dark, open to everyone, then one theme per strength tier you can reach. Text stays neutral and the primary is
// for actions; each theme owns a tinted ground, a pair of lights, an emblem and a
// reward effect.
export const themes: Record<ActiveTheme, Theme> = {
  // Dark: plain charcoal with a blue accent, no light. Open to everyone.
  dark: {
    name: "dark",
    colors: {
      background: "#111113",
      text: "#F4F4F5",
      primary: "#3B82F6",
      secondary: "#1C1C1E",
      accent: "#93C5FD",
      surface: "#1C1C1E",
      border: "#2C2C2E",
    },
    fonts,
    borderRadius: 16,
    light: [],
    emblem: "contrast",
    reward: "confetti",
  },
  // Ember: everyone starts here. Coals below, smoke-red above.
  beginner: {
    name: "beginner",
    colors: {
      background: "#160D0C",
      text: "#F4F4F5",
      primary: "#FF8A5C",
      secondary: "#261917",
      accent: "#FFC56B",
      surface: "#261917",
      border: "#3D2824",
    },
    fonts,
    borderRadius: 16,
    light: [
      { color: "#FF5A2B", x: 0.5, y: 1.02, r: 1.25, opacity: 0.42 },
      { color: "#B3204D", x: 0.05, y: 0.02, r: 0.95, opacity: 0.34 },
    ],
    emblem: "flame",
    reward: "embers",
  },
  // Grove: C tier. Sun through the canopy, moss at the edge.
  intermediate: {
    name: "intermediate",
    colors: {
      background: "#07130F",
      text: "#F4F4F5",
      primary: "#5FD394",
      secondary: "#12231C",
      accent: "#2E8B57",
      surface: "#12231C",
      border: "#20392F",
    },
    fonts,
    borderRadius: 16,
    light: [
      { color: "#1FB08A", x: 0.95, y: 0.02, r: 1.15, opacity: 0.36 },
      { color: "#6E9B2E", x: 0, y: 0.8, r: 1, opacity: 0.28 },
    ],
    emblem: "leaf",
    reward: "leaves",
  },
  // Tide: B tier. Surface light above, a teal current below.
  advanced: {
    name: "advanced",
    colors: {
      background: "#070F20",
      text: "#F4F4F5",
      primary: "#7C9CFF",
      secondary: "#121D36",
      accent: "#3558C0",
      surface: "#121D36",
      border: "#223155",
    },
    fonts,
    borderRadius: 16,
    light: [
      { color: "#2F6BFF", x: 0.5, y: -0.04, r: 1.3, opacity: 0.46 },
      { color: "#12B5C9", x: 1, y: 0.88, r: 1, opacity: 0.28 },
    ],
    emblem: "water",
    reward: "rain",
  },
  // Nocturne: A tier. Violet night, pink on the horizon.
  elite: {
    name: "elite",
    colors: {
      background: "#110A1F",
      text: "#F4F4F5",
      primary: "#D08BFF",
      secondary: "#1F1533",
      accent: "#9932CC",
      surface: "#1F1533",
      border: "#35264F",
    },
    fonts,
    borderRadius: 16,
    light: [
      { color: "#7A3CF0", x: 0, y: 0.05, r: 1.25, opacity: 0.46 },
      { color: "#E0459B", x: 1, y: 0.72, r: 1.05, opacity: 0.28 },
    ],
    emblem: "moon",
    reward: "stars",
  },
  // Champion: S tier. Gold spotlight on black, bronze floor.
  god: {
    name: "god",
    colors: {
      background: "#0B0803",
      text: "#F4F4F5",
      primary: "#FFD54A",
      secondary: "#1D170B",
      accent: "#FFE45C",
      surface: "#1D170B",
      border: "#3A2E15",
    },
    fonts,
    borderRadius: 16,
    light: [
      { color: "#FFC21A", x: 0.5, y: -0.1, r: 1.15, opacity: 0.4 },
      { color: "#B4571B", x: 0.5, y: 1.08, r: 1.1, opacity: 0.36 },
    ],
    emblem: "trophy",
    reward: "confetti",
  },
};

/** Maps any stored id to a live theme; retired ones fall back to Ember. */
export const resolveTheme = (id: string | null | undefined): ActiveTheme =>
  id && Object.prototype.hasOwnProperty.call(themes, id) ? (id as ActiveTheme) : "beginner";
