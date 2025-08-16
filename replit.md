# FormFlow - Google Forms to Typeform Converter

## Overview

FormFlow is a web application that transforms Google Forms into beautiful, Typeform-style experiences with one question per screen and smooth transitions. Users paste a Google Form URL, customize the theme, and get an enhanced form experience where responses are submitted directly to the original Google Form and appear in the connected Google Sheet.

The application parses Google Forms HTML to extract questions, options, and metadata, then displays them in a modern, mobile-responsive interface with progress tracking and keyboard navigation.

## Recent Changes (August 16, 2025)

### ✅ Major Feature Enhancements - Preview vs Deployed Forms & Sharing
- **Preview vs Deployed Form System**: Implemented complete form lifecycle with preview and deployed states
- **Enhanced Customization Interface**: Created comprehensive tabbed interface (Design, Settings, Share) with sticky preview panel
- **Customizable Share Links**: Added custom URL slugs for memorable form links (e.g., `/f/my-awesome-form`)
- **Complete Sharing Suite**: Direct links, embed codes, iframe widgets with copy-to-clipboard functionality
- **Form Status Management**: Visual deployment status indicators and dedicated deploy workflow
- **Improved Spacing**: Enhanced margins throughout interface, especially navbar-to-content and above-footer spacing

### ✅ Fixed Critical Issues
- **Form Submission**: Enhanced Google Forms submission with better field name mapping and authentication handling
- **Type Detection**: Fixed parser to properly distinguish between radio button multiple choice (single selection) and checkbox multiple choice (multiple selection)
- **Dropdown Detection**: Enhanced dropdown multiple choice detection to use proper dropdown UI instead of radio buttons
- **Theme Persistence**: Fixed shared form links to properly apply selected color themes via URL parameters
- **Complete Theme Integration**: Enhanced Next/Submit button and progress bar to use selected theme colors
- **Linear Scale Detection**: Fixed parser priority to properly detect linear scales before multiple choice, preventing misclassification
- **Enhanced Linear Scale UI**: Improved scale rendering with proper start/end labels and numeric button layout
- **Date Input Detection**: Enhanced parser to prioritize date question detection using text patterns and form elements
- **Enhanced Date Picker UI**: Improved date input styling with calendar widget and selected date preview
- **Time Input Detection**: Enhanced parser to prioritize time question detection using text patterns and AM/PM indicators
- **Enhanced Time Picker UI**: Improved time input styling with 12-hour format display and time selection widget
- **Enhanced Landing Page**: Added comprehensive Features and How It Works sections with professional design and clear value propositions
- **UI Improvements**: Removed keyboard shortcuts (M/N keys) and added more whitespace for better visual hierarchy
- **Field Name Extraction**: Implemented 6 different methods to extract correct entry field names from Google Forms

### ✅ Enhanced Question Type Support
Now supports all major Google Forms input types with proper type distinction:
- Short answer and paragraph text inputs
- Multiple choice (radio buttons - single selection) with extracted options  
- Checkboxes (multiple selection) with proper multi-value handling
- Dropdown menus with option selection
- Linear scale (numeric rating buttons)
- Star rating system with visual feedback
- File upload interface with drag-and-drop
- Date and time input fields
- Multiple choice grid (with fallback message)
- Checkbox grid (with fallback message)

### ✅ Improved Parser Logic
- Priority-based type detection: checkboxes detected before radio buttons to prevent misclassification
- Enhanced selectors for modern Google Forms HTML structure
- Comprehensive debug logging for troubleshooting form parsing
- Better option extraction with multiple fallback strategies

### ✅ Enhanced User Experience
- **Preview vs Share Workflow**: Clear distinction between testing (preview) and live (deployed) form versions
- **Advanced Customization Options**: Introduction page settings, custom URL configuration, comprehensive theme system
- **Professional Sharing Tools**: One-click copy for direct links and embed codes, iframe preview functionality
- **Improved Visual Hierarchy**: Enhanced spacing between sections, better content flow with sticky preview panels
- **Custom URL Support**: Pretty URLs with custom slugs for branded form sharing experiences
- **Deployment Status Tracking**: Visual indicators for form deployment state with deployment confirmation
- Desktop directional navigation buttons (removed M/N keyboard shortcuts per user request)
- Shareable form links with theme persistence via URL parameters
- Enhanced error handling and validation
- Mobile-responsive design with smooth animations
- Comprehensive footer with navigation and legal links
- Complete legal documentation (Privacy Policy, Terms of Service, Cookie Policy)
- Additional informational pages (How It Works, Features)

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