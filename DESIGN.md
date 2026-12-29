# Startline Design System (`DESIGN.md`)

> Locked visual direction reference: [docs/ui-concept.jpg](docs/ui-concept.jpg)  
> Aesthetic: **Swiss-Editorial Athletic** — crisp architectural off-white, deep obsidian ink, single electric cobalt accent, unobstructed photography, and precision tabular data typography.

---

## 1. Color Tokens (OKLCH, Light & Dark)

| Semantic Token | Light Mode (`:root`) | Dark Mode (`.dark`) | Usage |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `oklch(0.984 0.002 247)` (`#F8F9FA`) | `oklch(0.145 0.010 264)` | Page background canvas |
| `--bg-surface` | `oklch(1 0 0)` (`#FFFFFF`) | `oklch(0.185 0.012 264)` | Cards, nav bar, inputs, drawers |
| `--bg-subtle` | `oklch(0.962 0.004 256)` | `oklch(0.225 0.014 264)` | Secondary pills, table headers, hover fills |
| `--border-hairline` | `oklch(0.915 0.007 260)` (`#E5E7EB`) | `oklch(0.285 0.015 264)` | 1px card, input, and section dividers |
| `--ink-primary` | `oklch(0.160 0.012 264)` (`#0B0D12`) | `oklch(0.970 0.004 260)` | Headings, primary copy, dark CTA fills |
| `--ink-secondary` | `oklch(0.455 0.024 256)` (`#4B5563`) | `oklch(0.735 0.015 260)` | Subtitles, metadata (>= 4.5:1 contrast) |
| `--accent` | `oklch(0.546 0.215 262.8)` (`#2563EB`) | `oklch(0.665 0.190 260)` | Primary links, Explore CTA, active tabs, Early Bird tag |
| `--accent-hover` | `oklch(0.488 0.217 264.4)` (`#1D4ED8`) | `oklch(0.725 0.175 260)` | Interactive accent hover state |
| `--status-open` | `oklch(0.525 0.140 160)` | `oklch(0.700 0.140 160)` | Verified badges, confirmed check-ins |
| `--status-warn` | `oklch(0.580 0.165 55)` | `oklch(0.750 0.150 65)` | Low slot warnings, hold countdowns |
| `--status-danger` | `oklch(0.555 0.205 26)` | `oklch(0.680 0.185 26)` | Errors, DQ/cancelled states |

## 2. Typography

- **Display (`--font-display`):** `Plus Jakarta Sans` (700/800), tight tracking (`-0.03em`), `text-wrap: balance`, line-height `1.06`.
- **Body (`--font-sans`):** `DM Sans` (400/500/600), max prose measure `68ch`, line-height `1.55`.
- **Data & Measurements (`--font-mono`):** `JetBrains Mono` (500), `font-variant-numeric: tabular-nums` — reserved strictly for dates, IST times, distances (`21.1K · 10K · 5K`), slot counts (`14 SPOTS LEFT`), registration codes (`SL-7HW4P2`), and `₹` prices.

## 3. Non-Negotiable Craft Rules

1. **Zero photo overlays:** Never place floating glass pills, badges, or text on top of event or hero photographs. Place captions, status labels, and pricing cleanly outside/below the image frame.
2. **No kickers/eyebrows above headings:** Let headings carry authority through scale, weight, and spacing.
3. **No nested cards or gradient text:** Use crisp 1px hairlines, generous whitespace, and clear typographic contrast.
4. **Consistent vector iconography:** Use `lucide-react` (`strokeWidth={1.75}`) exclusively—never raw emojis as UI icons.
5. **Outdoor race-day legibility:** Maintain >= 4.5:1 contrast across all light/dark states and clear `:focus-visible` outlines.
