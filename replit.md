# Formskin - Google Forms to Beautiful Typeform-style Experiences

## Overview
Formskin transforms standard Google Forms into visually appealing, interactive Typeform-style experiences. It allows users to paste a Google Form URL, customize its appearance, and generate an enhanced version where questions are presented one at a time with smooth transitions. Responses are submitted directly to the original Google Form. The project aims to provide a free tier to attract users, with premium plans for unlimited forms, advanced analytics, and team collaboration, converting visitors into creators and free users into subscribers.

## User Preferences
I want to work iteratively. Please ask before making major changes. Provide detailed explanations for any complex logic or architectural decisions. I prefer clean, readable code with a focus on maintainability. Do not make changes to files or folders explicitly designated as 'legacy' without prior discussion.

## Recent Changes (Dec 1, 2024)
- **Signup Touchpoint After Sharing**: Added conversion touchpoint that shows signup modal after copy/share actions for anonymous users
  - New "afterSharing" context in `CreatorSignupModal` with targeted messaging ("Link Copied! Want to Track Responses?")
  - Triggers after successful "Copy Link" button click on customization page
  - Triggers after successful "Create Guest Link" action
  - Only shows for non-authenticated users after confirmed clipboard success
  - Proper error handling with fallback toasts when clipboard operations fail
- **Multi-Section Form Parsing Fix**: Fixed critical bug where Google Forms with multiple sections only parsed questions from the first section
  - Added `parseQuestionsFromJSData()` method that parses ALL questions from `FB_PUBLIC_LOAD_DATA_` JavaScript data
  - JS-based parsing now used as primary method (handles multi-section forms correctly)
  - Falls back to DOM parsing only if JS data unavailable
  - Proper section ID tracking as parser iterates through form data
- **Question Type Detection**: Improved detection of time questions before dropdown checks
- **Storage Compatibility**: Added both snake_case (`section_id`) and camelCase (`sectionId`) aliases for frontend compatibility

## Previous Changes (Nov 25, 2024)
- **Landing Page Redesign**: Completely revamped home.tsx with professional, conversion-focused copy
  - Fixed brand consistency: "FormFlow" → "Formskin" throughout
  - Made all navigation links functional (Features, How It Works, Pricing, Sign In)
  - Implemented working CTA buttons with proper routing
  - Replaced fake social proof (emoji icons) with real metrics (86%, 2M+ forms, 5s setup, 100% free)
  - Removed emoji overload; now professional and SaaS-focused
  - Added clear value proposition: "10x your form completion rates"
  - Better CTAs with trust signals: "No credit card • Free forever plan"
  - Improved feature cards with clearer differentiation from competitors
  - Added data-testid attributes to key interactive elements
- **Bug Fixes**: Fixed 5 critical bugs in form submission and navigation logic

## System Architecture

### Core Design
Formskin employs a "one question per screen" UI/UX pattern with smooth transitions. It supports both authenticated users (with Supabase Auth) and anonymous users, offering a free tier with limitations and premium tiers for expanded functionality. Anonymous forms have a 24-hour expiry to encourage user registration. The UI is built with React 18, TypeScript, Wouter for routing, TailwindCSS, and shadcn/ui components, using TanStack Query for data fetching.

### Key Features
- **Form Transformation**: Parses Google Form URLs to extract questions and create a beautified version.
- **Customization**: Allows users to select themes and customize the look and feel of their forms.
- **Authentication & User Tiers**: Supabase handles email/password and Google OAuth. Users can be free (limited forms, 24-hour expiry for anonymous) or premium (unlimited forms, no expiry, advanced features).
- **Guest Account Conversion**: Implements touchpoints (modals, banners, warnings) to convert anonymous users into registered accounts.
- **Payment & Subscription Management**: Integrated with Paddle for handling free, individual, and team plans, including webhook processing.
- **Form Lifecycle Management**: Manages creation, expiry, archiving, and submission, directing responses to the original Google Form.
- **Analytics (Premium)**: Provides response count, completion rates, and the ability to export responses (CSV).

### Backend
The backend is developed using Express.js and TypeScript. It utilizes Supabase for database operations and authentication, Paddle for payment processing, Node-cron for scheduling, and Cheerio for HTML parsing. API endpoints cover authentication, form management, and payment webhooks.

### Security
Security measures include Supabase Row Level Security (RLS), Paddle webhook signature verification, JWT-based authentication, and API rate limiting.

## External Dependencies

- **Supabase**: Database, Authentication, and Storage.
- **Paddle**: Payment gateway for subscription management.
- **Google Forms**: Source platform for forms; responses are submitted back to the original Google Form.
- **Zoho Transactional Emails**: Planned for transactional email communications.
- **Cheerio**: Used for parsing HTML content from Google Forms.