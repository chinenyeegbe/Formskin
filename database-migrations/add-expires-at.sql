-- Add expires_at column to forms table for tracking 24-hour guest form expiry
ALTER TABLE public.forms 
ADD COLUMN expires_at timestamp with time zone;

-- Add index for faster expiry queries
CREATE INDEX idx_forms_expires_at ON public.forms(expires_at);

-- Optional: Auto-archive expired anonymous forms (can be run as a cron job)
-- UPDATE public.forms 
-- SET is_archived = true 
-- WHERE is_anonymous = true 
-- AND expires_at IS NOT NULL 
-- AND expires_at < now();
