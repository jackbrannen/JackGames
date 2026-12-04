// ─── Typography ───────────────────────────────────────────────────────────────

export const FONT_SIZE = {
  eyebrow:       11,   // exception: uppercase/letter-spaced metadata labels only (e.g. "ROUND 2 OF 5")
  min:           13,   // absolute minimum for all reading text
  small:         14,
  body:          16,
  bodyLg:        18,
  sectionHeader: 17,   // labels that title a section (Players, Scores, etc.)
  note:          15,   // the one-line note under a title, secondary copy
  heading:       20,
  title:         28,   // the one title style (UI standards, round 1)
  headingLg:     28,
  big:           32,   // a word or name that is the point of the screen
  headline:      40,   // the end screen's result line
  huge:          48,   // a countdown number
  word:          "clamp(32px, 10vw, 52px)",   // Mr. White's word card
  card:          77,   // Word Birds' letter cards
}

// A word that shrinks to fit its box instead of breaking mid-word (Decrypto's
// keywords): its parent needs containerType: "inline-size". Never below the
// 13px floor; a heavy uppercase letter is about 0.72em wide.
export const fitFont = (text, maxPx, perChar = 0.72) =>
  `max(${FONT_SIZE.min}px, min(${maxPx}px, calc(100cqw / ${(Math.max(1, String(text).length) * perChar).toFixed(2)})))`

export const FONT_WEIGHT = {
  regular:  400,
  medium:   500,
  semibold: 600,
  bold:     700,
  heavy:    800,   // section headers, eyebrow labels
  black:    900,   // headings, primary action buttons
}

// ─── Opacity ──────────────────────────────────────────────────────────────────

export const OPACITY = {
  disabled: 0.35,  // buttons only — handled by global CSS, not inline
  muted:    0.65,  // floor for text on colored backgrounds
  moderate: 0.75,  // eyebrow labels, secondary info
  normal:   0.85,  // standard body text
  full:     1.0,
}

// ─── Spacing (8px grid) ───────────────────────────────────────────────────────

export const SPACE = {
  xs:   8,
  sm:   16,
  md:   20,
  lg:   24,
  xl:   28,
  xxl:  32,
  xxxl: 48,
}

// ─── Shared colors ────────────────────────────────────────────────────────────

// One Boys/Girls pair everywhere (Word Birds' blue and pink), unless a game's
// team colors are part of the game.
export const TEAM = { boys: "#628ab3", girls: "#b769aa" }
export const RED = "#F04F52"     // a harmful choice
export const ON_RED = "#FFFFFF"  // text on RED
export const ON_TEAM = "#FFFFFF" // text on a team color
export const GREEN = "#22C55E"   // here / done

// ─── Layout ───────────────────────────────────────────────────────────────────

export const FOOTER_H = 56   // height of the sticky footer bar
export const SIDE = 24       // side margin on every screen

// Larger screens (iPads, laptops): a screen's content sits in a centered
// column COLUMN wide. Colored bands (status bar, turn line, lobby header) and
// page backgrounds still run edge to edge; GUTTER is the space either side of
// the column (0 on a phone), set in global.css from the window width. Fixed
// bars (footer, menu, top bars) inset by it so they line up with the column.
export const COLUMN = 640
export const GUTTER = "var(--jg-gutter, 0px)"
// A side padding that lands on the column's edge plus `px`.
export const sideX = (px = SIDE) => `calc(${px}px + ${GUTTER})`
// Spread into a block's style to make it the centered column.
export const COL = { width: "100%", maxWidth: COLUMN, marginLeft: "auto", marginRight: "auto" }
export const BOTTOM_PAD = `calc(${FOOTER_H + 8}px + env(safe-area-inset-bottom))`

// ─── Gaps (common spacing between elements) ───────────────────────────────────

export const GAP = {
  card:      3,    // between two-column card rows (player list, scores)
  selection: 6,    // between Selections rows
  result:    12,   // between Results answer cards
  section:   24,   // between major sections on a page
}

// ─── Card dimensions ──────────────────────────────────────────────────────────

export const CARD = {
  // Two-column split card (score/number left, content right)
  leftWidth:    48,   // narrow left block (number, score badge)
  leftWidthWide: 52,  // wider left block (for scores 100+)
  padding:      "13px 16px",  // standard card content padding
  paddingVert:  "13px 0",     // left block vertical padding (centered)

  // Single well card (mid-dark background)
  wellPadding:  "16px 20px",
}

// ─── Reusable style objects ───────────────────────────────────────────────────

export const STYLE = {
  sectionHeader: {
    fontSize:   FONT_SIZE.sectionHeader,
    fontWeight: FONT_WEIGHT.heavy,
    color:      `color-mix(in srgb, var(--ink) ${OPACITY.normal * 100}%, transparent)`,
  },
  eyebrow: {
    fontSize:      FONT_SIZE.min,
    fontWeight:    FONT_WEIGHT.heavy,
    textTransform: "uppercase",
    letterSpacing: "0.15em",
    opacity:       OPACITY.moderate,
  },

  // Two-column card: left block (cool-dark)
  cardLeft: (darkColor, width = CARD.leftWidth) => ({
    padding:        CARD.paddingVert,
    minWidth:       width,
    flexShrink:     0,
    background:     darkColor,
    fontSize:       FONT_SIZE.bodyLg,
    fontWeight:     FONT_WEIGHT.black,
    color:          "var(--on-dark)",
    display:        "flex",
    alignItems:     "center",
    justifyContent: "center",
  }),

  // Two-column card: right block (mid-dark)
  cardRight: (midColor) => ({
    padding:    CARD.padding,
    flex:       1,
    background: midColor,
    display:    "flex",
    alignItems: "center",
  }),

  // Single well card
  well: (midColor) => ({
    background: midColor,
    padding:    CARD.wellPadding,
  }),

  // Player name in card
  playerName: {
    fontSize:   FONT_SIZE.sectionHeader,
    fontWeight: FONT_WEIGHT.bold,
  },

}
