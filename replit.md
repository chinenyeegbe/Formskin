# Formskin - Google Forms to Beautiful Typeform-style Experiences

## Overview

Formskin transforms Google Forms into beautiful, modern Typeform-style experiences with one question per screen and smooth transitions. Users paste a Google Form URL, customize the theme, and get an enhanced form experience where responses are submitted directly to the original Google Form.

## Architecture (Updated: January 4, 2026)

### Authentication & User Management
- **Supabase Auth**: Email/password authentication + Google OAuth integration
- **User Tiers**: Free tier (3 forms) and Premium tier (unlimited forms)
- **Session Management**: JWT-based authentication with Supabase session handling
- **Anonymous Users**: Can create up to 3 forms with 24-hour expiry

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
2. **Authentication**: Authenticated users → Unlimited persistence; Anonymous → 24-hour expiry
3. **Sharing**: Each form gets unique beautified URL with Formskin branding
4. **Archiving**: Manual archiving or automatic after 24 hours for anonymous forms
5. **Submission**: Responses go to original Google Form + stored in Formskin analytics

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
