# Fyll - Google Forms to Typeform Converter

Transform any Google Form into a beautiful Typeform-style experience with one question per screen and smooth transitions. All responses are submitted directly to the original Google Form and appear in the linked Google Sheet.

## Design Language

Fyll uses a **Notion-inspired** interface: a calm greyscale canvas with a single,
deliberate blue accent used only where it amplifies clarity (primary actions, key
metrics, active states, focus rings). The visual system lives in
`client/src/index.css` (design tokens + motion layer) and `tailwind.config.ts`.

- **Greyscale-first**: warm near-white surfaces, ink text, hairline borders, soft elevation.
- **One touch of color**: a restrained blue (`--primary`) — see the semantic color tokens.
- **Motion layer**: reusable entrance/hover animations (`animate-fade-in-up`,
  `animate-scale-in`, `hover-lift`, staggered `anim-delay-*`) that always honor
  `prefers-reduced-motion`.
- **Dark mode**: full token parity via the `.dark` class.

## Features

- 🎨 **Beautiful Interface**: Typeform-inspired design with smooth animations
- 📝 **One Question Per Screen**: Enhanced user experience with progress tracking  
- 🎯 **Full Compatibility**: Supports all Google Forms question types
- 🔄 **Direct Submission**: Responses go directly to original Google Sheet
- 🎨 **Theme Customization**: Choose brand colors to match your style
- 📱 **Mobile Responsive**: Works perfectly on all devices
- ⌨️ **Keyboard Navigation**: Use Enter/Shift+Enter to navigate questions

## Supported Question Types

- Short answer text
- Paragraph (long text)
- Multiple choice (radio buttons)
- Checkboxes (multiple selection)
- Dropdown menus
- Date picker
- Time picker
- Linear scale
- Multiple choice grids
- Checkbox grids

## How It Works

1. **Parse Form**: Paste a Google Form shareable link
2. **Extract Structure**: Backend parses HTML to extract questions, options, and form metadata
3. **Customize**: Choose your brand colors and theme
4. **Transform**: Display questions one at a time with smooth transitions
5. **Submit**: Responses are sent directly to the original Google Form endpoint

## Tech Stack

### Frontend
- **React 18** with TypeScript
- **Wouter** for routing
- **TailwindCSS** for styling
- **Radix UI** components via shadcn/ui
- **TanStack Query** for API state management
- **Framer Motion** for animations

### Backend
- **Express.js** with TypeScript
- **Cheerio** for HTML parsing
- **Zod** for validation
- **In-memory storage** for form metadata

## Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd formflow
 
2. Install dependencies and configure environment:
```bash
npm install
```

Create a `.env` file in the project root with:
```
VITE_SUPABASE_URL=<your-supabase-project-url>
VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>
# Optional server-side (if different from VITE_*)
SUPABASE_URL=<your-supabase-project-url>
SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

3. Run the development server:
```bash
PORT=3001 npm run dev
```

### Authentication

The app uses Supabase authentication with magic link email sign-in.

- Client initializes Supabase via `client/src/lib/supabase.ts`.
- API requests include the Supabase access token in the `Authorization` header.
- Server validates requests using Supabase middleware (`server/supabaseAuth.ts`).
- The authenticated user is upserted into storage for downstream usage.

### Migration Notes

- Replit authentication and tooling have been removed.
- Removed Replit Vite plugins and dev banner script.
- Replit-specific files (`server/replitAuth.ts`, legacy `client/src/hooks/useAuth.ts`) were deleted.
- `.replit` and `replit.md` remain for historical context; they are not required.

### Production Build

```bash
npm run build
npm run start
```
