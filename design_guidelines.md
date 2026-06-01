# Formskin Design Guidelines

## Design Approach
**Reference-Based**: Drawing from Typeform's approachable elegance, Linear's precision, and Notion's clarity. This creates a product-led experience where the interface itself demonstrates the platform's capability to make forms beautiful.

## Color System
**Notion-inspired greyscale with one deliberate accent.** The chrome is built almost
entirely from neutral greys; a single calm blue (`--primary`) is the only chromatic
color, applied sparingly where it amplifies clarity (primary actions, key metrics,
active/selected states, links, focus rings). All colors are exposed as semantic
tokens in `client/src/index.css` and consumed via Tailwind classes — never hard-code
`gray-*`, `indigo-*`, or `purple-*`.

- **Surfaces**: `bg-background` (warm near-white canvas), `bg-card` (brighter), `bg-muted` (subtle fills)
- **Text**: `text-foreground` (ink), `text-muted-foreground` (slate)
- **Borders**: `border-border` (hairline)
- **Accent**: `text-primary` / `bg-primary` (blue), `bg-accent` (faint blue tint)
- **Semantic**: keep amber for warnings, red/`destructive` for danger, emerald/teal for success
- **Elevation**: soft, low-contrast shadows (`shadow-sm` → `shadow-lg`)
- **Dark mode**: full parity via the `.dark` class

## Typography System
**Primary Font**: Inter (Google Fonts) - clean, modern, excellent readability
**Accent Font**: Cal Sans or Space Grotesk - for hero headlines and branding moments

**Hierarchy**:
- Hero Headlines: 56-64px (3.5-4rem), accent font, font-weight: 700
- Section Titles: 36-48px (2.25-3rem), primary font, font-weight: 700
- Form Questions: 28-32px (1.75-2rem), primary font, font-weight: 600
- Body Text: 16-18px (1-1.125rem), primary font, font-weight: 400
- UI Labels: 14px (0.875rem), primary font, font-weight: 500
- Metadata/Captions: 12-13px (0.75-0.8125rem), primary font, font-weight: 400

## Layout System
**Spacing Units**: Tailwind 3, 4, 6, 8, 12, 16, 24 for consistent rhythm

**Container Widths**:
- Marketing pages: max-w-7xl
- Form display: max-w-3xl (optimal reading width for questions)
- Dashboard: max-w-screen-2xl
- Auth pages: max-w-md

**Grid Strategy**:
- Dashboard: 12-column grid for flexible layouts
- Form gallery: 3 columns desktop (grid-cols-3), 2 tablet (md:grid-cols-2), 1 mobile

## Component Library

### Navigation (Marketing/App)
**Top Navigation**: Fixed header, backdrop-blur, subtle border-bottom
- Logo left, navigation center, CTA + profile right
- Height: 64px (h-16)
- Internal padding: px-6, py-4

### Form Display Components
**Question Cards**: Full-screen, centered approach (Typeform-style)
- One question per view, smooth transitions
- Question text prominent at top-third
- Input field below with generous spacing (mt-12)
- Progress indicator: Thin bar top (h-1), shows completion percentage
- Navigation: Subtle arrow buttons bottom-right, keyboard shortcuts displayed

**Input Variants**:
- Text inputs: Large, rounded-lg, border focus states, px-6 py-4
- Multiple choice: Card-based buttons, rounded-xl, hover lift effect
- Rating scales: Interactive button groups, icon-based or numeric
- File upload: Dashed border drag-drop zone, rounded-xl

### Dashboard Components
**Stats Cards**: Rounded-2xl, shadow-sm elevation
- Icon top-left, metric large center, trend indicator bottom
- Padding: p-6
- Grid: 4 columns desktop, 2 tablet, 1 mobile

**Form List**: Table view with card aesthetic
- Row hover states with subtle background shift
- Columns: Form name, responses, status badge, last modified, actions
- Actions: Icon buttons (edit, share, analytics, delete)

**Analytics Graphs**: Clean line charts and bar graphs
- Use Chart.js or Recharts
- Subtle grid lines, bold data lines
- Tooltips on hover with detailed metrics

### Authentication Pages
**Layout**: Centered card (max-w-md), full-height flex layout
- Split design option: 50/50 with illustration/gradient panel left, form right
- Logo top-center of form area
- Form card: rounded-2xl, shadow-xl, p-8
- Social auth buttons: Full width, rounded-lg, icon + text
- Divider: "or continue with email" between social and email inputs
- Input fields: Stacked with labels, rounded-lg, py-3 px-4
- Submit button: Full width, rounded-lg, py-3, prominent
- Footer links: text-sm, centered below card

### Branding Footer
**Structure**: Three-column desktop layout
- Column 1: Logo + tagline, social icons
- Column 2: Quick links (Product, Features, Pricing, etc.)
- Column 3: Resources + Support links
- Bottom bar: Copyright left, legal links right
- Padding: pt-16 pb-8, border-top subtle
- Background: Slight contrast from main background

### Buttons & CTAs
**Primary**: Rounded-lg, px-6 py-3, font-medium, shadow-sm
**Secondary**: Rounded-lg, px-6 py-3, border-2, font-medium
**Hero Buttons on Images**: Backdrop-blur-md background, rounded-lg, px-8 py-4, text-white
**Icon Buttons**: Rounded-full, p-2-3, hover background shift

### Cards & Containers
**Standard Cards**: rounded-xl, shadow-sm, p-6, border subtle
**Feature Cards**: rounded-2xl, p-8, icon top, title, description stacked
**Form Preview Cards**: rounded-xl, overflow-hidden, thumbnail top, details p-4

### Form Elements
**Input Fields**: rounded-lg, border, px-4 py-3, focus ring
**Dropdowns**: rounded-lg, custom arrow, max-height with scroll
**Checkboxes/Radio**: Custom styled, rounded variants (rounded-md for checkbox, rounded-full for radio)
**Toggle Switches**: Rounded-full track, smooth transition

## Images Section

**Marketing Hero**: 
- Large hero image showcasing beautiful form interface
- Full-width section with image right, content left (60/40 split)
- Image: Mockup of Typeform-style interface on desktop/mobile devices
- Buttons overlaid use backdrop-blur-md

**Dashboard Screenshots**:
- Feature section showing analytics dashboard
- 2-column layout with screenshot right, description left
- Images: Clean dashboard views with charts and metrics

**Before/After Comparison**:
- Split view showing Google Forms → Formskin transformation
- Side-by-side cards with visual comparison
- Images: Actual form screenshots showing the transformation

**Authentication Background** (optional):
- Abstract gradient or geometric pattern panel for split auth layout
- Subtle, professional, non-distracting

## Animations
**Purposeful Motion Layer** (defined as utilities in `client/src/index.css`):
- **Entrances**: `animate-fade-in`, `animate-fade-in-up`, `animate-fade-in-down`,
  `animate-scale-in`, `animate-slide-in` — short (350–500ms), eased
  (`cubic-bezier(0.22, 1, 0.36, 1)`), and applied to headings, cards, and modals.
- **Orchestration**: stagger lists/grids with `anim-delay-*` classes or
  `style={{ animationDelay: \`${i * 80}ms\` }}` for a gentle cascade.
- **Hover**: `hover-lift` for cards/tiles (translateY -3px + soft shadow).
- **Buttons**: `active:scale-[0.98]`, hover elevation on primary.
- **Ambient**: `animate-float` and `animate-shimmer` (loading skeletons) used sparingly.
- **Accessibility**: a global `prefers-reduced-motion` guard disables all of the above.
- Keep it quiet — motion should clarify hierarchy and state, never distract.

## Accessibility
- Consistent focus indicators (ring-2 offset-2)
- ARIA labels for icon buttons and form controls
- Keyboard navigation for all interactive elements
- Sufficient contrast ratios throughout
- Form labels always visible, never placeholder-only