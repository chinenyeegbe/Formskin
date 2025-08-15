# FormFlow - Google Forms to Typeform Converter

Transform any Google Form into a beautiful Typeform-style experience with one question per screen and smooth transitions. All responses are submitted directly to the original Google Form and appear in the linked Google Sheet.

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
