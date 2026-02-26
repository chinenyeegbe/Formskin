-- Migration: Fix form_events schema and drop responses table
-- Run this SQL in the Supabase SQL Editor for the Fyll project (gxxcibgkzzlkhyviggod)

-- 1. Add missing columns to form_events for analytics
ALTER TABLE public.form_events
  ADD COLUMN IF NOT EXISTS form_id uuid REFERENCES public.forms(id),
  ADD COLUMN IF NOT EXISTS session_id text,
  ADD COLUMN IF NOT EXISTS question_index integer,
  ADD COLUMN IF NOT EXISTS question_id text;

-- 2. Make form_enhancement_id nullable (since we now use direct form_id)
ALTER TABLE public.form_events
  ALTER COLUMN form_enhancement_id DROP NOT NULL;

-- 3. Create indexes for analytics queries
CREATE INDEX IF NOT EXISTS idx_form_events_form_id ON public.form_events(form_id);
CREATE INDEX IF NOT EXISTS idx_form_events_session_id ON public.form_events(session_id);
CREATE INDEX IF NOT EXISTS idx_form_events_event_type ON public.form_events(event_type);
CREATE INDEX IF NOT EXISTS idx_form_events_form_session ON public.form_events(form_id, session_id);

-- 4. Drop the responses table (Fyll must NEVER store actual form responses)
DROP TABLE IF EXISTS public.responses CASCADE;

-- 5. Verify form_claims table exists and has correct structure
-- (should already exist per schema, but verify FK constraints)
-- No changes needed if table already exists.
