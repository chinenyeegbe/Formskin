# FormFlow - Google Forms to Typeform Converter

## Overview

FormFlow is a web application that transforms Google Forms into beautiful, Typeform-style experiences with one question per screen and smooth transitions. Users paste a Google Form URL, customize the theme, and get an enhanced form experience where responses are submitted directly to the original Google Form and appear in the connected Google Sheet.

The application parses Google Forms HTML to extract questions, options, and metadata, then displays them in a modern, mobile-responsive interface with progress tracking and keyboard navigation.

## Recent Changes (August 15, 2025)

### ✅ Fixed Critical Issues
- **Form Submission**: Fixed Google Forms submission compatibility with proper field name mapping and response handling
- **Options Extraction**: Enhanced parser to correctly extract options from multiple choice, checkboxes, and linear scale questions
- **Theme Application**: Implemented dynamic theme system that applies brand colors throughout the entire form experience

### ✅ Enhanced Question Type Support
Now supports all major Google Forms input types:
- Short answer and paragraph text inputs
- Multiple choice with extracted options  
- Checkboxes with multiple selection
- Dropdown menus
- Linear scale (numeric rating)
- Star rating system
- File upload interface
- Date and time inputs
- Multiple choice grid (basic support)
- Checkbox grid (basic support)

### ✅ Improved User Experience
- Desktop keyboard navigation (M to continue, N to go back)
- Shareable form links with theme persistence
- Enhanced error handling and validation
- Mobile-responsive design with smooth animations

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

**Frontend Architecture**
- React 18 with TypeScript for type safety and modern React features
- Wouter for lightweight client-side routing instead of React Router
- TailwindCSS with CSS variables for styling and theming
- shadcn/ui components built on Radix UI primitives for consistent, accessible UI
- TanStack Query for server state management and caching
- Vite as the build tool and development server

**Backend Architecture**
- Express.js server with TypeScript
- In-memory storage using Map-based implementation for form data and responses
- Cheerio for HTML parsing of Google Forms
- Zod for runtime validation and type safety
- RESTful API design with proper error handling

**Form Processing Pipeline**
- HTML fetching and parsing using Cheerio to extract form structure
- Question type mapping supporting all Google Forms input types
- Field name extraction for proper form submission mapping
- Direct submission to Google Forms endpoints to maintain data flow

**Data Storage Strategy**
- In-memory storage for development and simple deployments
- Prepared for database migration with Drizzle ORM and PostgreSQL schema
- Form metadata, questions, and responses stored in separate collections
- UUID-based identifiers for all entities

**Styling and Theming**
- CSS custom properties for dynamic theme switching
- Predefined color schemes with gradient support
- Mobile-first responsive design
- Smooth animations and transitions using CSS and component state

## External Dependencies

**Core Libraries**
- React ecosystem: React 18, TypeScript, Wouter router
- UI Framework: TailwindCSS, Radix UI via shadcn/ui components
- State Management: TanStack Query for server state
- Form Handling: React Hook Form with Zod resolvers
- Build Tools: Vite with TypeScript support

**Backend Services**
- Google Forms: Target platform for form parsing and submission
- Cheerio: Server-side HTML parsing and DOM manipulation
- Express.js: Web server framework with middleware support

**Development Tools**
- ESBuild: Fast JavaScript bundling for production builds
- PostCSS: CSS processing with Autoprefixer
- Replit deployment: Platform-specific integrations and banners

**Database (Prepared)**
- Drizzle ORM: Type-safe database toolkit
- PostgreSQL: Primary database option via Neon serverless
- Connection pooling and migration support configured