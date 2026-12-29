# UI conventions

**Calm by default, game by reward.** Everyday screens are quiet and lead with
the workout. The game styling (glow, Orbitron, particles) appears only at earned
moments: a PR, a rank-up, workout complete.

## Rules

1. **One focus per screen.** One primary (solid accent) button at most. The main
   action is visible without scrolling. If two things compete, demote or cut one.
2. **Surfaces.** Cards are `cardSurface` / `<Card>` / `<StatusPanel>`: neutral
   fill, `radius.card`, no border, no shadow, no glow. Never nest a card in a
   card; use spacing or a `<Divider>`. Prefer plain rows on the page over a card
   that holds one row. `surface.raised` is for controls on top of a card.
3. **Type.** System font everywhere. Orbitron (`STATUS_FONT`) is allowed in two
   places: the strength rank letter, and inside a `glow` panel or
   `StatusFontContext` on reward screens. Sizes come from `variant`, 14 minimum.
   Two or three sizes per card. Chart axes may be 12.
4. **Case.** Sentence case for headings, labels and buttons. No all caps, no
   letter-spaced micro-labels, no `[TAG]` brackets, no "01" section numbers.
5. **Color.** Neutral text and surfaces. Theme primary = actions, selection and
   the one live progress bar. Tier color = the strength rank mark and its bar,
   nothing else (not lift names, not weights, not borders). Trend green/red only
   on deltas.
6. **Text contrast.** Use `tone` (primary, secondary, muted, faint); all pass
   4.5:1. `ghost` and `hairline` are for rules, tracks and icons, never text. No
   hand-written alpha such as `text + "80"`.
7. **Scoring.** Strength = letters (C-). Level = plain numbers ("Level 4").
   Never show a letter rank for a level.
8. **Copy.** Plain words: "7 more percentile points to C", not "[QUEST] Raise
   STRENGTH". XP, not EXP. Correct plurals ("1 exercise"). Never let a button
   label truncate; shorten it.
9. **Empty states.** Say what is missing ("Not logged yet"). Never show a zero
   as if it were a score, or a grid of zeros.
10. **Tokens.** Use `space`, `radius` and `type`. No raw hex except media
    overlays and third-party brand colors.

## Charts

Calm means less decoration, not less data. Keep the charts people chase: the
1,000 lb club ladder, the E to S ladder, 14-day bars, sparklines, the activity
heatmap. Charts may use tier colors and the push/pull/legs colors, always with a
label or key. No borders, glow or gridlines unless a value needs them.

## Themes

`lib/ui/theme.ts` holds Dark (plain, for everyone) and one per strength tier: Ember (E), Grove (C), Tide
(B), Nocturne (A), Champion (S). They share neutral text; each has its own tinted
ground, two-color `light` (`ThemeLight`), `emblem` and `reward` effect. Retired ids
resolve to Ember through `resolveTheme`.

## Shared pieces

`Card`, `StatusPanel` (`title`, `glow`), `SectionLabel`, `NavRow`, `Button` /
`StatusButton`, `StartButton`, `IconButton`, `Chip` / `StatusChip`,
`StatusSegmented`, `SegmentedTabs`, `Stat` / `StatStrip`, `StatRow`, `Divider`,
`ProgressHairline`, `SoftBar`, `Badge`, `EmptyState`, `ScreenModal`,
`BottomSheet`. Use these before writing a new one.

UI is checked by eye on the simulator, not in unit tests.
