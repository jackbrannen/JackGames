// Colors (HSB-derived from the primary, per DOCS.md "Color System") and the
// platform's type/spacing scale, copied from platform/app/components/styles.js.
//   bg    HSB(290, 38, 38)  primary
//   dark  hue +10, B −9    cards
//   mid   hue +5,  B −5    secondary wells
//   wl    hue −10, B +9    unused-but-defined warm light
//   deep  hue +10, B −20   status bar, footer
export const THEME = {
  bg: "#5B3C61",
  dark: "#4A2E4A",
  mid: "#513454",
  wl: "#694A78",
  deep: "#2E1C2E",
  accent: "#FBDF54",
  done: "#22C55E",
  ink: "#FFFFFF",
}

export const FONT_SIZE = {
  min: 13,
  small: 14,
  body: 16,
  bodyLg: 18,
  sectionHeader: 17,
  heading: 20,
  headingLg: 28,
}

export const FONT_WEIGHT = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
  heavy: 800,
  black: 900,
}

export const OPACITY = {
  muted: 0.65,
  moderate: 0.75,
  normal: 0.85,
  full: 1,
}

export const SPACE = { xs: 8, sm: 16, md: 20, lg: 24, xl: 28, xxl: 32, xxxl: 48 }
export const GAP = { card: 3, selection: 6, result: 12, section: 24 }

export const FOOTER_H = 56
export const STATUS_H = 44

export const STYLE = {
  sectionHeader: {
    fontSize: FONT_SIZE.sectionHeader,
    fontWeight: FONT_WEIGHT.heavy,
    opacity: OPACITY.normal,
  },
  heading: {
    fontSize: FONT_SIZE.headingLg,
    fontWeight: FONT_WEIGHT.heavy,
    lineHeight: 1.2,
  },
  body: {
    fontSize: FONT_SIZE.body,
    fontWeight: FONT_WEIGHT.semibold,
    lineHeight: 1.45,
    opacity: OPACITY.normal,
  },
}
