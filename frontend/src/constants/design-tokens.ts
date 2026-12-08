/**
 * Internal design tokens for CrewStage (BookMyShow-inspired palette & layout scale).
 * Used strictly for styling components — never rendered as visible UI content.
 */
export const COLORS = {
  primary: {
    50: "#fdf2f3",
    100: "#fbe5e8",
    200: "#f5c2c9",
    300: "#f3919e",
    400: "#eb4e62",
    500: "#e51a35",
    600: "#c0162d",
    700: "#9c1224",
    800: "#770d1c",
    900: "#56101a",
    950: "#380b11",
  },
  secondary: {
    50: "#fcf2f4",
    100: "#f9e6e9",
    200: "#f2c5cb",
    300: "#ed97a2",
    400: "#e6566a",
    500: "#dc354b",
    600: "#b72034",
    700: "#941a2a",
    800: "#711420",
    900: "#52141d",
    950: "#350d13",
  },
  accent: {
    50: "#fcf2f4",
    100: "#f9e6e9",
    200: "#f2c5cb",
    300: "#ed97a2",
    400: "#e6566a",
    500: "#dc354b",
    600: "#b72034",
    700: "#941a2a",
    800: "#711420",
    900: "#52141d",
    950: "#350d13",
  },
  neutral: {
    50: "#f7f7f7",
    100: "#f0f0f0",
    200: "#dbdbdb",
    300: "#c2c2c2",
    400: "#9e9e9e",
    500: "#808080",
    600: "#6b6b6b",
    700: "#575757",
    800: "#424242",
    900: "#333333",
    950: "#212121",
  },
  white: "#ffffff",
  success: "#22c55e",
  warning: "#f59e0b",
  error: "#ef4444",
} as const;

export const SPACING = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
} as const;

export const RADIUS = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 10,
  xl: 20,
  full: 9999,
} as const;

export const SHADOWS = {
  sm: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  lg: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
} as const;
