
 CREATE TABLE public.automation_hooks ( 
   id uuid NOT NULL DEFAULT gen_random_uuid(), 
   workspace_id uuid NOT NULL, 
   form_enhancement_id uuid NOT NULL, 
   trigger text NOT NULL, 
   destination text NOT NULL, 
   config jsonb NOT NULL DEFAULT '{}'::jsonb, 
   enabled boolean NOT NULL DEFAULT true, 
   created_at timestamp without time zone NOT NULL DEFAULT now(), 
   CONSTRAINT automation_hooks_pkey PRIMARY KEY (id), 
   CONSTRAINT automation_hooks_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id), 
   CONSTRAINT automation_hooks_form_enhancement_id_fkey FOREIGN KEY (form_enhancement_id) REFERENCES public.form_enhancements(id) 
 ); 
 CREATE TABLE public.form_claims ( 
   id uuid NOT NULL DEFAULT gen_random_uuid(), 
   form_id uuid NOT NULL, 
   workspace_id uuid NOT NULL, 
   claimed_by_user_id uuid NOT NULL, 
   claim_status text NOT NULL DEFAULT 'pending'::text CHECK (claim_status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'expired'::text])), 
   claimed_at timestamp without time zone NOT NULL DEFAULT now(), 
   CONSTRAINT form_claims_pkey PRIMARY KEY (id), 
   CONSTRAINT form_claims_form_id_fkey FOREIGN KEY (form_id) REFERENCES public.forms(id), 
   CONSTRAINT form_claims_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id), 
   CONSTRAINT form_claims_claimed_by_user_id_fkey FOREIGN KEY (claimed_by_user_id) REFERENCES public.profiles(id) 
 ); 
 CREATE TABLE public.form_enhancements ( 
   id uuid NOT NULL DEFAULT gen_random_uuid(), 
   form_id uuid NOT NULL, 
   workspace_id uuid NOT NULL, 
   theme_id uuid, 
   status text NOT NULL DEFAULT 'active'::text CHECK (status = ANY (ARRAY['active'::text, 'archived'::text, 'disabled'::text])), 
   enhancement_url_slug text NOT NULL UNIQUE, 
   watermark_enabled boolean NOT NULL DEFAULT true, 
   upsell_enabled boolean NOT NULL DEFAULT false, 
   created_at timestamp without time zone NOT NULL DEFAULT now(), 
   updated_at timestamp without time zone NOT NULL DEFAULT now(), 
   deleted_at timestamp without time zone, 
   CONSTRAINT form_enhancements_pkey PRIMARY KEY (id), 
   CONSTRAINT form_enhancements_form_id_fkey FOREIGN KEY (form_id) REFERENCES public.forms(id), 
   CONSTRAINT form_enhancements_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id), 
   CONSTRAINT form_enhancements_theme_id_fkey FOREIGN KEY (theme_id) REFERENCES public.themes(id) 
 ); 
 CREATE TABLE public.form_events ( 
   id uuid NOT NULL DEFAULT gen_random_uuid(), 
   form_enhancement_id uuid NOT NULL, 
   event_type text NOT NULL CHECK (event_type = ANY (ARRAY['page_view'::text, 'view_question'::text, 'drop_off'::text, 'submit'::text])), 
   section_index integer, 
   device_type text, 
   metadata jsonb NOT NULL DEFAULT '{}'::jsonb, 
   created_at timestamp without time zone NOT NULL DEFAULT now(), 
   CONSTRAINT form_events_pkey PRIMARY KEY (id), 
   CONSTRAINT form_events_form_enhancement_id_fkey FOREIGN KEY (form_enhancement_id) REFERENCES public.form_enhancements(id) 
 ); 
 CREATE TABLE public.forms ( 
   id uuid NOT NULL DEFAULT gen_random_uuid(), 
   external_provider text NOT NULL DEFAULT 'google_forms'::text, 
   external_form_id text NOT NULL, 
   original_form_url text NOT NULL, 
   discovered_via text NOT NULL DEFAULT 'user_added'::text, 
   created_at timestamp without time zone NOT NULL DEFAULT now(), 
   last_seen_at timestamp without time zone NOT NULL DEFAULT now(), 
   structure jsonb NOT NULL DEFAULT '{}'::jsonb, 
   is_archived boolean NOT NULL DEFAULT false, 
   archived_at timestamp without time zone, 
   CONSTRAINT forms_pkey PRIMARY KEY (id) 
 ); 
 CREATE TABLE public.profiles ( 
   id uuid NOT NULL, 
   email text NOT NULL, 
   full_name text, 
   avatar_url text, 
   default_workspace_id uuid, 
   created_at timestamp without time zone NOT NULL DEFAULT now(), 
   last_active_at timestamp without time zone NOT NULL DEFAULT now(), 
   CONSTRAINT profiles_pkey PRIMARY KEY (id), 
   CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) 
 ); 
 CREATE TABLE public.themes ( 
   id uuid NOT NULL DEFAULT gen_random_uuid(), 
   workspace_id uuid, 
   name text NOT NULL, 
   base_theme text NOT NULL DEFAULT 'default'::text, 
   config jsonb NOT NULL DEFAULT '{}'::jsonb, 
   created_at timestamp without time zone NOT NULL DEFAULT now(), 
   CONSTRAINT themes_pkey PRIMARY KEY (id), 
   CONSTRAINT themes_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) 
 ); 
 CREATE TABLE public.workspace_members ( 
   id uuid NOT NULL DEFAULT gen_random_uuid(), 
   workspace_id uuid NOT NULL, 
   user_id uuid NOT NULL, 
   role text NOT NULL DEFAULT 'editor'::text CHECK (role = ANY (ARRAY['owner'::text, 'admin'::text, 'editor'::text, 'viewer'::text])), 
   created_at timestamp without time zone NOT NULL DEFAULT now(), 
   updated_at timestamp without time zone NOT NULL DEFAULT now(), 
   CONSTRAINT workspace_members_pkey PRIMARY KEY (id), 
   CONSTRAINT workspace_members_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id), 
   CONSTRAINT workspace_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) 
 ); 
 CREATE TABLE public.workspaces ( 
   id uuid NOT NULL DEFAULT gen_random_uuid(), 
   name text NOT NULL, 
   owner_user_id uuid NOT NULL, 
   plan_tier text NOT NULL DEFAULT 'free'::text, 
   billing_customer_id text, 
   billing_status text, 
   settings jsonb NOT NULL DEFAULT '{}'::jsonb, 
   created_at timestamp without time zone NOT NULL DEFAULT now(), 
   updated_at timestamp without time zone NOT NULL DEFAULT now(), 
   CONSTRAINT workspaces_pkey PRIMARY KEY (id) 
 ); 
