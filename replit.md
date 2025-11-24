# Formskin - Google Forms to Beautiful Typeform-style Experiences

## Overview
Formskin transforms standard Google Forms into visually appealing, interactive Typeform-style experiences. It allows users to paste a Google Form URL, customize the form's appearance, and generate an enhanced version where questions are presented one at a time with smooth transitions. Responses are submitted directly to the original Google Form, providing a seamless upgrade to the user's data collection process. The project aims to provide a free tier to attract users, with premium plans for unlimited forms, advanced analytics, and team collaboration, converting visitors into creators and free users into subscribers.

## User Preferences
I want to work iteratively. Please ask before making major changes. Provide detailed explanations for any complex logic or architectural decisions. I prefer clean, readable code with a focus on maintainability. Do not make changes to files or folders explicitly designated as 'legacy' without prior discussion.

## System Architecture

### Core Design
Formskin employs a "one question per screen" UI/UX pattern with smooth transitions to enhance user engagement. It supports both authenticated users (with Supabase Auth) and anonymous users, offering a free tier with limitations and premium tiers for expanded functionality. Anonymous forms have a 24-hour expiry to encourage user registration.

### Key Features
- **Form Transformation**: Parses Google Form URLs to extract questions and create a beautified version.
- **Customization**: Allows users to select themes and customize the look and feel of their forms.
- **Authentication & User Tiers**: Supabase handles email/password and Google OAuth. Users can be free (3 forms, 24-hour expiry for anonymous) or premium (unlimited forms, no expiry, advanced features).
- **Guest Account Conversion**: Implements a series of touchpoints (modals, banners, warnings) to convert anonymous users into registered accounts.
- **Payment & Subscription Management**: Integrated with Paddle for handling free, individual, and team plans, including webhook processing for subscription lifecycle events.
- **Form Lifecycle Management**: Manages creation, expiry (for anonymous forms), archiving, and submission, with responses directed to the original Google Form.
- **Analytics (Premium)**: Provides response count, completion rates, and the ability to export responses (CSV).
- **Cron Jobs**: Scheduled tasks for form archiving, expiry warnings, and discovering public forms.

### Frontend
- Built with React 18, TypeScript, Wouter for routing, TailwindCSS, and shadcn/ui components.
- Uses TanStack Query for data fetching and Supabase JS SDK for authentication.
- Key pages include Landing, Login/Signup, Dashboard, Customization, and the Beautified Form Display.
- Contexts (`SupabaseAuthContext`, `ThemeContext`) and custom hooks (`useSupabaseAuth`, `useFormLimit`) manage global state and logic.

### Backend
- Developed using Express.js and TypeScript.
- Utilizes Supabase for database operations and authentication, Paddle for payment processing, Node-cron for scheduling, and Cheerio for HTML parsing.
- API endpoints cover authentication, form management (create, save, archive, retrieve), and payment webhooks.

### Security
- Implements Supabase Row Level Security (RLS), Paddle webhook signature verification, JWT-based authentication, and API rate limiting.

## External Dependencies

- **Supabase**: Database, Authentication, and Storage.
- **Paddle**: Payment gateway for subscription management (Individual and Team plans).
- **Google Forms**: The source platform for forms that are beautified; responses are submitted back to the original Google Form.
- **Zoho Transactional Emails**: Planned for transactional email communications (e.g., signup, warnings, payment notifications).
- **Cheerio**: Used for parsing HTML content from Google Forms.