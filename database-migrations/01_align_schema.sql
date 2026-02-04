-- Migration to align with Application Model while respecting Workspace Schema
-- This migration adds necessary columns to 'forms' table if they are missing,
-- but prefers using the existing 'structure' JSONB column where appropriate.

-- 1. Ensure 'forms' table has necessary columns or indexes
-- The reference schema has:
-- id, external_provider, external_form_id, original_form_url, discovered_via,
-- created_at, last_seen_at, structure (JSONB), is_archived, archived_at

-- We need to ensure we can query by 'is_archived' (already there)
-- and potentially by user ownership via 'form_claims'.

-- 2. Add 'is_watermark_removed' to 'forms' if not present, or store in 'structure'.
-- User's prompt mentioned: "even if you want to use the beautiful url and action url , create a new migration file that builds on the reference schema."
-- This suggests we CAN add columns if beneficial.

DO $$
BEGIN
    -- Check and add 'is_watermark_removed' if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'forms' AND column_name = 'is_watermark_removed'
    ) THEN
        ALTER TABLE public.forms ADD COLUMN is_watermark_removed boolean DEFAULT false;
    END IF;

    -- Check and add 'beautified_url' if it doesn't exist (for faster lookup than JSONB)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'forms' AND column_name = 'beautified_url'
    ) THEN
        ALTER TABLE public.forms ADD COLUMN beautified_url text UNIQUE;
    END IF;

    -- Check and add 'action_url' if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'forms' AND column_name = 'action_url'
    ) THEN
        ALTER TABLE public.forms ADD COLUMN action_url text;
    END IF;
    
    -- Check and add 'title' if it doesn't exist (useful for sorting/filtering without JSON parsing)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'forms' AND column_name = 'title'
    ) THEN
        ALTER TABLE public.forms ADD COLUMN title text;
    END IF;

    -- Check and add 'description' if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'forms' AND column_name = 'description'
    ) THEN
        ALTER TABLE public.forms ADD COLUMN description text;
    END IF;
    
    -- Check and add 'user_id' ONLY IF it makes sense for direct ownership, 
    -- BUT the workspace schema uses 'form_claims'. 
    -- We will SKIP adding 'user_id' to 'forms' to respect the workspace model.
    -- Ownership is handled by 'form_claims' (form_id, claimed_by_user_id).

END $$;

-- 3. Create 'responses' table if it doesn't exist (Application Model relies on it)
CREATE TABLE IF NOT EXISTS public.responses (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    form_id uuid NOT NULL REFERENCES public.forms(id) ON DELETE CASCADE,
    question_id text, -- Can be UUID or string ID from Google Forms
    value text, -- JSON stringified answer
    submitted_at timestamp with time zone DEFAULT now(),
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT responses_pkey PRIMARY KEY (id)
);

-- Enable RLS on responses
ALTER TABLE public.responses ENABLE ROW LEVEL SECURITY;

-- 4. Create 'questions' table if it doesn't exist (Optional, as structure stores them)
-- The app seems to use 'questions' table in 'supabase-storage.ts', 
-- so we should probably create it to support full functionality if 'structure' isn't enough for individual question querying.
-- However, 'structure' JSONB in 'forms' might be the primary source for rendering.
-- If 'supabase-storage.ts' writes to 'questions', we need it.

CREATE TABLE IF NOT EXISTS public.questions (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    form_id uuid NOT NULL REFERENCES public.forms(id) ON DELETE CASCADE,
    title text,
    type text,
    options jsonb,
    required boolean DEFAULT false,
    order_index integer,
    field_name text,
    section_id text,
    description text,
    grid_columns jsonb,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT questions_pkey PRIMARY KEY (id)
);

-- Enable RLS on questions
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

-- 5. Policies (adjusting for Workspace model)

-- Responses policies
-- Allow insert by anyone (public forms)
DROP POLICY IF EXISTS responses_insert_public ON public.responses;
CREATE POLICY responses_insert_public ON public.responses
    FOR INSERT WITH CHECK (true);

-- Allow view by form owner (via form_claims)
DROP POLICY IF EXISTS responses_select_owner ON public.responses;
CREATE POLICY responses_select_owner ON public.responses
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.form_claims fc
            WHERE fc.form_id = responses.form_id
            AND fc.claimed_by_user_id = auth.uid()
            AND fc.claim_status = 'approved'
        )
    );

-- Questions policies
-- Allow view by anyone (public forms)
DROP POLICY IF EXISTS questions_select_public ON public.questions;
CREATE POLICY questions_select_public ON public.questions
    FOR SELECT USING (true);

-- Allow modification by form owner
DROP POLICY IF EXISTS questions_all_owner ON public.questions;
CREATE POLICY questions_all_owner ON public.questions
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.form_claims fc
            WHERE fc.form_id = questions.form_id
            AND fc.claimed_by_user_id = auth.uid()
            AND fc.claim_status = 'approved'
        )
    );
