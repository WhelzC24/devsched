# DevSched Brand Identity System

> Academic scheduling PWA for BISU Calape Campus
> Warm editorial design system (Claude/Anthropic inspired)

---

## Brand Essence

**DevSched** — where "Dev" (development/progress) meets "Sched" (schedule). An academic tool that feels like a well-designed editorial publication, not a sterile productivity app.

**Personality:** Warm, academic, trustworthy, unhurried
**Audience:** Philippine university students, instructors, and administrators
**Tone:** Literary salon meets modern product design

---

## Color Palette

### Primary Colors

| Token | Hex | Name | Usage |
|-------|-----|------|-------|
| `--accent` | `#c96442` | Terracotta | Primary CTA, brand moments, logo accent |
| `--accent-light` | `#d97757` | Coral | Hover states, secondary emphasis |
| `--accent-dark` | `#b54f32` | Deep Terracotta | Active states, depth |

### Neutral Ramp

| Token | Hex | Name | Usage |
|-------|-----|------|-------|
| `--fg` | `#141413` | Anthropic Near Black | Headings, strong emphasis |
| `--fg-2` | `#3d3d3a` | Dark Warm | Primary body text |
| `--muted` | `#5e5d59` | Olive Gray | Secondary text |
| `--meta` | `#87867f` | Stone Gray | Footnotes, metadata |
| `--surface-warm` | `#e8e6dc` | Warm Sand | Interactive surfaces |
| `--surface` | `#faf9f5` | Ivory | Cards, elevated panels |
| `--bg` | `#f5f4ed` | Parchment | Page background |

### Semantic Colors

| Token | Hex | Name | Usage |
|-------|-----|------|-------|
| `--success` | `#17a34a` | Emerald | Success states |
| `--warn` | `#eab308` | Amber | Warnings, deadlines |
| `--danger` | `#b53333` | Error Crimson | Errors, high priority |

### Palette Rules

1. **Terracotta is the only chromatic accent** — used for primary CTAs and highest-signal brand moments
2. **All neutrals are warm-toned** — every gray has yellow-brown undertone, no cool blue-grays
3. **Parchment is the canvas** — never use pure white as page background
4. **Ring shadows over drop shadows** — `0px 0px 0px 1px` patterns for interactive states

---

## Typography

### Font Stacks

```css
--font-display: Georgia, "Times New Roman", serif;
--font-body: system-ui, -apple-system, sans-serif;
--font-mono: ui-monospace, "JetBrains Mono", Menlo, monospace;
```

### Type Scale

| Role | Size | Weight | Line Height | Notes |
|------|------|--------|-------------|-------|
| Display / Hero | 64px | 500 | 1.10 | Maximum impact, book-title presence |
| Section Heading | 52px | 500 | 1.20 | Feature section anchors |
| Sub-heading | 32px | 500 | 1.10 | Card titles, feature names |
| Feature Title | 25px | 500 | 1.20 | Small feature headings |
| Body Large | 20px | 400 | 1.60 | Intro paragraphs |
| Body | 16px | 400 | 1.60 | Standard body text |
| Caption | 14px | 400 | 1.43 | Metadata, descriptions |
| Label | 12px | 400-500 | 1.25 | Badges, small labels |
| Overline | 10px | 400 | 1.60 | Uppercase labels |

### Typography Rules

1. **Serif for headlines, sans for UI** — Georgia carries all headline content; system-ui handles functional text
2. **Single weight for serifs** — all headlines use weight 500, no bold
3. **Relaxed body line-height** — 1.60 for literary reading experience
4. **Tight-but-not-compressed headings** — line-heights of 1.10-1.30

---

## Logo Directions

### Direction 1: Editorial Serif Wordmark

**Concept:** Refined typographic wordmark emphasizing the editorial, literary quality of the brand.

**Visual Description:**
- "DevSched" set in Georgia or similar serif typeface
- "Dev" in Anthropic Near Black (#141413)
- "Sched" in Terracotta (#c96442)
- Tight letter-spacing, medium weight (500)
- Horizontal lockup with optional "BISU Calape Campus" subtitle

**Logo Variations:**
1. **Full Wordmark** — "DevSched" horizontal
2. **Stacked** — "Dev" above "Sched" for square formats
3. **Icon Only** — Capital "D" in terracotta circle
4. **Dark Mode** — "Dev" in Ivory, "Sched" in Coral

**Clear Space:** Minimum 1x height of the "D" on all sides
**Minimum Size:** 80px width for digital, 20mm for print

**Generation Prompt:**
```
Clean minimal wordmark logo for 'DevSched' academic scheduling app. 
Serif typography similar to Georgia font. 'Dev' in warm charcoal 
(#2a2a27), 'Sched' in terracotta (#c96442). Horizontal layout on 
pure white background. Academic, editorial, sophisticated. No icons, 
no symbols, just refined typography. High contrast, crisp edges, 
vector-style rendering. --ar 16:9 --style raw
```

---

### Direction 2: Abstract Scheduling Symbol

**Concept:** A geometric mark representing the intersection of time (calendar) and connection (academic collaboration).

**Visual Description:**
- Abstract mark combining calendar grid + connection nodes
- Terracotta (#c96442) primary, Warm Sand (#e8e6dc) secondary
- Clean geometric forms, slightly rounded corners (8-12px radius)
- Works as standalone icon or with wordmark

**Logo Variations:**
1. **Symbol + Wordmark** — Icon left, "DevSched" right
2. **Symbol Only** — For favicon, app icon, small spaces
3. **Wordmark Only** — Text with subtle accent underline
4. **Monochrome** — Single color for limited palettes

**Clear Space:** Minimum 0.75x symbol width on all sides
**Minimum Size:** 24px for digital, 8mm for print

**Generation Prompt:**
```
Abstract geometric logo symbol for academic scheduling app. 
Combines calendar grid motif with connected nodes representing 
collaboration. Terracotta orange (#c96442) on white background. 
Clean modern design, slightly rounded corners, minimal detail. 
Works as app icon or favicon. Vector style, crisp edges, 
professional branding. --ar 1:1 --style raw
```

---

### Direction 3: Academic Monogram System

**Concept:** Sophisticated "DS" monogram with ligature connection, evoking academic tradition and modern design.

**Visual Description:**
- Interlocking "D" and "S" with shared vertical stroke
- Terracotta (#c96442) primary with subtle gradient to Coral (#d97757)
- Serif letterforms with editorial character
- Optional circular or rounded-rectangle container

**Logo Variations:**
1. **Monogram + Wordmark** — "DS" symbol with "DevSched" text
2. **Monogram Only** — For app icon, favicon, stamps
3. **Lockup with Subtitle** — "DS" + "DevSched" + "BISU Calape Campus"
4. **Favicon Version** — Simplified single-letter "D" mark

**Clear Space:** Minimum 0.5x monogram height on all sides
**Minimum Size:** 16px for favicon, 32px for app icon

**Generation Prompt:**
```
Elegant academic monogram logo combining letters 'D' and 'S' for 
'DevSched' app. Serif typography, interlocking design with shared 
vertical stroke. Terracotta orange (#c96442) gradient to coral 
(#d97757). Clean white background. Sophisticated, editorial feel, 
suitable for university branding. Vector style, crisp edges, 
professional. --ar 1:1 --style raw
```

---

## Logo Usage Rules

### Do

- ✅ Use provided color variations only
- ✅ Maintain minimum clear space
- ✅ Use on approved background colors (Parchment, Ivory, White)
- ✅ Scale proportionally
- ✅ Use high-resolution versions for print

### Don't

- ❌ Stretch or distort the logo
- ❌ Add drop shadows or effects
- ❌ Change the colors or opacity
- ❌ Place on busy backgrounds without contrast
- ❌ Rotate or skew the logo
- ❌ Recreate the logo in other fonts

### Background pairings

| Logo Version | Approved Backgrounds |
|--------------|---------------------|
| Full Color | White, Parchment (#f5f4ed), Ivory (#faf9f5) |
| Dark Mode | Near Black (#141413), Dark Surface (#30302e) |
| Monochrome | Any solid color with sufficient contrast |

---

## Spacing System

Base unit: 8px

```
--space-1: 4px;
--space-2: 8px;
--space-3: 12px;
--space-4: 16px;
--space-5: 20px;
--space-6: 24px;
--space-8: 32px;
--space-12: 48px;
```

**Section spacing:** 96px desktop, 64px tablet, 48px mobile
**Card padding:** 24-32px internal
**Button padding:** Asymmetric (0px 12px 0px 8px) or balanced (8px 16px)

---

## Border Radius Scale

```
--radius-sm: 8px;      /* Standard buttons, cards */
--radius-md: 12px;     /* Primary buttons, inputs */
--radius-lg: 16px;     /* Featured containers */
--radius-pill: 9999px; /* Chip-like elements */
```

**Rule:** No sharp corners (< 6px) on buttons or cards — softness is core identity

---

## Elevation System

| Level | Treatment | Use |
|-------|-----------|-----|
| Flat | No shadow, no border | Parchment background |
| Contained | `1px solid #f0eee6` | Standard cards |
| Ring | `0px 0px 0px 1px` ring shadows | Interactive states |
| Whisper | `rgba(0,0,0,0.05) 0px 4px 24px` | Elevated cards |

**Philosophy:** Ring shadows (0px 0px 0px 1px) create border-like halos — shadows pretending to be borders.

---

## Component Patterns

### Buttons

**Primary (Terracotta)**
```css
background: #c96442;
color: #faf9f5;
border-radius: 8px;
shadow: 0 0 0 1px #c96442;
```

**Secondary (Warm Sand)**
```css
background: #e8e6dc;
color: #4d4c48;
border-radius: 8px;
shadow: 0 0 0 1px #d1cfc5;
```

### Cards

```css
background: #faf9f5;
border: 1px solid #f0eee6;
border-radius: 12px;
shadow: rgba(0,0,0,0.05) 0px 4px 24px;
```

### Inputs

```css
background: #ffffff;
border: 1px solid #d1cfc5;
border-radius: 12px;
padding: 10px 14px;
focus: border-color #c96442, box-shadow 0 0 0 3px rgba(201,100,66,0.12);
```

---

## Responsive Behavior

### Breakpoints

| Name | Width | Key Changes |
|------|-------|-------------|
| Mobile | <479px | Stacked layout, compact type |
| Tablet | 768-991px | 2-column grids begin |
| Desktop | 992px+ | Full multi-column, max hero type (64px) |

### Touch Targets

- Minimum 44x44px for interactive elements
- Generous padding (8-16px vertical)
- Card surfaces as large touch targets

---

## Generation Prompts (Copy-Paste Ready)

### Wordmark
```
Clean minimal wordmark logo for 'DevSched' academic scheduling app. 
Serif typography similar to Georgia font. 'Dev' in warm charcoal 
(#2a2a27), 'Sched' in terracotta (#c96442). Horizontal layout on 
pure white background. Academic, editorial, sophisticated. No icons, 
no symbols, just refined typography. High contrast, crisp edges, 
vector-style rendering.
```

### Symbol
```
Abstract geometric logo symbol for academic scheduling app. 
Combines calendar grid motif with connected nodes representing 
collaboration. Terracotta orange (#c96442) on white background. 
Clean modern design, slightly rounded corners, minimal detail. 
Works as app icon or favicon. Vector style, crisp edges, 
professional branding.
```

### Monogram
```
Elegant academic monogram logo combining letters 'D' and 'S' for 
'DevSched' app. Serif typography, interlocking design with shared 
vertical stroke. Terracotta orange (#c96442) gradient to coral 
(#d97757). Clean white background. Sophisticated, editorial feel, 
suitable for university branding. Vector style, crisp edges, 
professional.
```

### App Icon
```
App icon for DevSched academic scheduling application. Simple 
capital letter 'D' in terracotta orange (#c96442) on white 
background with subtle warm shadow. Rounded corners (22% radius). 
Clean, minimal, professional. Suitable for iOS and Android app 
stores.
```

### Favicon
```
Favicon for DevSched academic app. Single capital letter 'D' in 
terracotta (#c96442) on transparent background. Minimal, clean, 
 recognizable at 16x16 pixels. Vector style.
```

---

## Implementation Notes

### Current Integration Points

1. **Sidebar Logo** (`Layout.tsx:238-252`)
   - Current: Simple "D" lettermark in terracotta circle
   - Update: Replace with chosen direction's icon

2. **Auth Page** (`Auth.tsx:247-258`)
   - Current: "D" square + "DevSched" wordmark
   - Update: Use chosen direction's full lockup

3. **Favicon** (`public/favicon.svg`)
   - Update: Use chosen direction's favicon version

4. **Loading Screen** (`AuthLoading.tsx`)
   - Current: Animated "D" mark
   - Update: Use chosen direction's animated version

### CSS Variables (Already Defined)

```css
--color-accent: #c96442;
--color-accent-light: #d97757;
--color-accent-dark: #b54f32;
--font-display: Georgia, "Times New Roman", serif;
```

---

## Brand Voice

### Tone Characteristics

- **Warm** — approachable, not clinical
- **Academic** — credible, not stuffy
- **Editorial** — refined, not flashy
- **Trustworthy** — reliable, not corporate

### Writing Style

- Use active voice
- Keep sentences concise
- Avoid jargon unless academic context
- Use serial commas (Oxford comma)
- Prefer present tense

### Example Copy

**Good:**
> "Track your coursework. Collaborate on projects. Stay on schedule."

**Avoid:**
> "Our revolutionary platform leverages cutting-edge technology to optimize your academic workflow!"

---

## Next Steps

1. **Choose a direction** — Editorial Wordmark, Abstract Symbol, or Monogram System
2. **Generate final assets** — Use provided prompts with image generation
3. **Export formats** — SVG for web, PNG for social, PDF for print
4. **Update codebase** — Replace current "D" mark with chosen direction
5. **Document variations** — Create asset library with all lockups

---

*Brand identity system for DevSched v1.0 — BISU Calape Campus*
