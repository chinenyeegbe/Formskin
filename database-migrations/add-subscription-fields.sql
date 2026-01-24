
-- Add subscription fields to users table
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS subscription_tier text DEFAULT 'free';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS subscription_status text DEFAULT 'active';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS paddle_customer_id text;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS paddle_subscription_id text;

-- Add watermark and expiry fields to forms table
ALTER TABLE public.forms ADD COLUMN IF NOT EXISTS is_watermark_removed boolean DEFAULT false;
-- expires_at already exists from previous migration
