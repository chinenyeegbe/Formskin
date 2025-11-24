# Formskin - Google Forms to Beautiful Typeform-style Experiences

## Overview

Formskin transforms Google Forms into beautiful, modern Typeform-style experiences with one question per screen and smooth transitions. Users paste a Google Form URL, customize the theme, and get an enhanced form experience where responses are submitted directly to the original Google Form.

## Architecture (Updated: January 4, 2026)

### Guest Account Conversion Flow (NEW)
- **Touchpoint 1 (After Creation)**: Modal shows after guest dismisses intro page - "Save Your Form Forever"
- **Touchpoint 2 (Before Expiry)**: Banner appears on form if <2 hours until expiry - shows countdown timer
- **Touchpoint 4 (After Expiry)**: Modal blocks access to expired form - "Link Has Expired"
- **24-Hour Expiry**: Anonymous forms auto-expire + get auto-archived after 24 hours
- **Signup Incentives**: Each modal highlights benefits (save permanently, manage dashboard, upgrade for unlimited)

### Authentication & User Management
- **Supabase Auth**: Email/password authentication + Google OAuth integration
- **User Tiers**: Free tier (3 forms) and Premium tier (unlimited forms)
- **Session Management**: JWT-based authentication with Supabase session handling
- **Anonymous Users**: Can create up to 3 forms with 24-hour expiry + smart nudging

### Database Schema (Supabase)

**forms Table:**
- `id`: Primary key (UUID)
- `user_id`: Foreign key to Supabase auth.users (NULL for anonymous)
- `original_url`: Original Google Form URL
- `beautified_url`: Unique beautified URL path
- `title`, `description`, `action_url`: Form metadata
- `theme`: Color theme selection
- `sections`, `intro_page`: JSONB configuration
- `is_anonymous`: Boolean flag for anonymous forms
- `is_archived`: Boolean flag for archived/expired forms
- `expires_at`: Timestamp when anonymous form expires (24 hours after creation)
- `created_at`, `updated_at`: Timestamps

**discover_forms Table:**
- Forms discovered via web scraping for discovery page
- `ai_blurb`: AI-generated social-style description

**payments Table:**
- `user_id`: Foreign key to users
- `paddle_customer_id`, `paddle_subscription_id`: Paddle integration IDs
- `is_premium`: Premium status flag
- `plan`: free, individual, team
- `status`: active, past_due, canceled
- `current_period_end`: Subscription period

**questions & responses Tables:**
- Support all 11 Google Forms input types
- Store user responses for analytics

### Payment Integration (Paddle)
- **Free Tier**: 3 forms maximum
- **Individual Plan**: Unlimited forms
- **Team Plan**: Unlimited forms + team seats
- **Webhook Handling**: Subscription created, updated, canceled, past_due events
- **Signature Verification**: RSA-SHA256 verification for webhook security

### Form Lifecycle
1. **Creation**: User pastes Google Form URL → Parser extracts questions → Saved to Supabase
2. **Anonymous Forms**: Timestamp set to 24h from now → Touchpoint 1 modal shown after intro
3. **Warning Period**: If <2h until expiry → Touchpoint 2 banner shown with countdown
4. **Expiry**: If form.expires_at <= now() → Touchpoint 4 modal blocks access
5. **Auto-Archive**: Cron job archives expired forms hourly
6. **Authenticated**: Forms never expire, persisted indefinitely
7. **Submission**: Responses go to original Google Form + stored in Formskin analytics

### Cron Jobs
- **Form Archiving** (hourly): Auto-archive expired anonymous forms (24h+ old)
- **Expiry Warnings** (every 6 hours): Send email warnings for forms expiring soon
- **Form Discovery** (daily at 2 AM): Scrape public Google Forms for discovery page

### API Endpoints

**Authentication:**
- `GET /api/auth/session` - Get current user session (requires auth)

**Forms:**
- `GET /api/forms/my-forms` - List authenticated user's forms
- `GET /api/forms/limit` - Check form creation limit and premium status
- `POST /api/forms/save` - Create/update form (authenticated or anonymous)
- `POST /api/forms/:id/archive` - Archive a form
- `GET /api/forms/by-id/:id` - Get form by ID with expiry/archive checks

**Payments:**
- `POST /api/payments/initialize` - Initialize payment record for user
- `POST /api/webhooks/paddle` - Paddle webhook endpoint

**Legacy Endpoints:**
- `POST /api/parse` - Parse Google Form HTML
- `POST /api/submit` - Submit form response
- `GET /api/forms/:id` - Get form and questions
- `GET /api/guest/:token` - Access form via guest link

### Frontend Architecture

**Pages:**
- `/` - Landing page
- `/login` - Email/password and Google OAuth login
- `/signup` - User registration
- `/dashboard` - User's forms list with sorting
- `/customize/:formId` - Theme customization
- `/form/:formId` - Beautified form display
- `/guest/:token` - Guest link access (24-hour links)

**Contexts:**
- `SupabaseAuthContext` - Authentication state management with Supabase
- `ThemeContext` - Dynamic theme switching

**Hooks:**
- `useSupabaseAuth()` - Access auth state and methods
- `useFormLimit()` - Check form creation limits

### Recently Completed (Jan 4, 2026)

## Dual Conversion Funnel: Creator + Visitor

### CREATOR Touchpoints (Form Owners - PRIMARY PRIORITY)
**Goal: Convert guests who created forms to signed-up users**

1. **C1 - After Form Beautification** (form-display.tsx)
   - Shows after guest dismisses intro page
   - Modal: "Save Your Beautiful Form"
   - Message: Highlights permanent saving + no expiry
   - CTA: [Save This Form] [Sign In] [Skip]

2. **C2 - On Customization Page** (form-customization.tsx)
   - Blue banner at top of customize page
   - Shows for anonymous forms
   - Message: "Create account to save theme preferences & analytics"
   - CTA: [Save Form] button
   - Auto-dismissible or click away

3. **C3 - Before Sharing Link** (planned: CustomizationSidebar.tsx)
   - Modal shows when clicking "Share" button
   - Message: "Get analytics & manage all your forms from one dashboard"
   - CTA: [Create Account] [Sign In] [Skip]

4. **C4 - 2 Hours Before Expiry** (planned: backend notification)
   - Email or in-app warning
   - Message: "Your form expires in 2 hours"
   - CTA: [Save Now]

### VISITOR Touchpoints (Form Fillers - SECONDARY)
**Goal: Convert people filling out forms to creators**

1. **V1 - Thank You Page** (thank-you.tsx)
   - Modal shows after form submission (if not signed in)
   - Message: "Like this form? Create your own beautiful forms"
   - Highlights benefits of creating with Formskin
   - CTA: [Create Your First Form] [Sign In] [Maybe Later]

2. **V2 - Footer Branding** (formskin-branding.tsx)
   - Updated to include visitor CTA
   - Right side: "Make your own →" link
   - Subtle but clickable call-to-action
   - Links to homepage to start creating

3. **V3 - Mid-Form Optional** (planned)
   - After answering halfway through form
   - Soft, non-intrusive CTA
   - Message: "Powered by Formskin - Create your own"

### Components
- `SignupNudgeModal.tsx` - For visitors (guest form fillers)
- `CreatorSignupModal.tsx` - For creators (form owners) with different messaging
- `FormskinBranding.tsx` - Updated with visitor CTA (V2)

### Database
- `expires_at` column added to forms table (24-hour tracking)
- Tracks creation time to show time-sensitive messaging

### User Experience Flow
**Creator Journey:**
Home → Paste URL → Customize → C1 Modal (Save?) → Preview → C2 Banner (Save?) → Share → C3 Modal (Save?) → Share Link

**Visitor Journey:**
Form Link → Fill Form → Submit → V1 Modal (Create?) → Thank You → V2 Footer CTA (Make own?)

### Conversion Metrics
- **C1**: Modal after beautification - catches early intent
- **C2**: Customization banner - time-sensitive urgency
- **C3**: Before sharing - wants analytics motivation
- **C4**: 2h warning - final push before expiry
- **V1**: Thank you page - immediate gratification
- **V2**: Footer link - ongoing reminder

### Planned Features (Not Yet Implemented)

1. **Form Discovery Page:**
   - Infinite scroll of discovered public forms
   - AI-generated blurbs for each form
   - CTA to beautify your own form

2. **Zoho Transactional Emails:**
   - User signup confirmation
   - Form archived notification
   - Payment success/failure
   - 24-hour expiry warning

3. **Form Scraper:**
   - Search public Google Forms via safe queries
   - Extract title + description
   - Generate AI blurbs
   - Store in discover_forms table

4. **Enhanced Branding:**
   - "Created with Formskin" sticky footer on all shared forms
   - Formskin logo in top-left
   - CTAs linking to landing page

## Environment Variables

**Required:**
- `VITE_SUPABASE_URL` - Supabase project URL
- `VITE_SUPABASE_ANON_KEY` - Supabase anonymous key
- `SUPABASE_SERVICE_KEY` - Supabase service role key (server-side)

**Optional:**
- `PADDLE_PUBLIC_KEY` - Paddle webhook signature verification key
- `ZOHO_API_KEY` - Zoho transactional mail API key
- `DATABASE_URL` - PostgreSQL connection (fallback for local development)

## Development

- Run `npm run dev` to start development server
- Supabase Auth handles client-side auth flows
- Cron jobs are disabled in development (only run in production)
- All forms created in dev are stored in Supabase (or in-memory fallback)

## Technology Stack

**Frontend:**
- React 18 + TypeScript
- Wouter for routing
- TailwindCSS + shadcn/ui components
- TanStack Query for data fetching
- Supabase JS SDK for auth

**Backend:**
- Express.js + TypeScript
- Supabase for database + auth
- Paddle for payments
- Node-cron for scheduled tasks
- Cheerio for HTML parsing

## Security

- Supabase Row Level Security (RLS) policies protect user data
- Paddle webhook signature verification prevents fraud
- JWT-based authentication with secure session handling
- Rate limiting on all API endpoints
- HTTPS-only in production
