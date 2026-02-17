-- Fix RLS performance issues by using scalar subqueries for auth.uid()

-- FORM_ENHANCEMENTS
DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'form_enhancements') THEN
        RAISE NOTICE 'Fixing RLS policy on public.form_enhancements...';
        
        DROP POLICY IF EXISTS "Members can manage enhancements" ON public.form_enhancements;
        
        -- Recreate with performance fix using (select auth.uid())
        -- Logic: Users can manage enhancements if they are members of the workspace associated with the enhancement
        CREATE POLICY "Members can manage enhancements" ON public.form_enhancements
        FOR ALL
        TO authenticated
        USING (
            exists (
                select 1 from public.workspace_members
                where workspace_members.workspace_id = form_enhancements.workspace_id
                and workspace_members.user_id = (select auth.uid())
            )
        )
        WITH CHECK (
            exists (
                select 1 from public.workspace_members
                where workspace_members.workspace_id = form_enhancements.workspace_id
                and workspace_members.user_id = (select auth.uid())
            )
        );
    END IF;
END $$;

-- FORMS
DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'forms') THEN
        RAISE NOTICE 'Fixing RLS policy on public.forms...';

        -- Fix "Members can view forms in their workspace"
        -- Current logic seems to link forms via form_enhancements -> workspace -> workspace_members
        DROP POLICY IF EXISTS "Members can view forms in their workspace" ON public.forms;
        
        CREATE POLICY "Members can view forms in their workspace" ON public.forms
        FOR ALL
        TO authenticated
        USING (
            exists (
                select 1 from public.form_enhancements
                join public.workspace_members on workspace_members.workspace_id = form_enhancements.workspace_id
                where form_enhancements.form_id = forms.id
                and workspace_members.user_id = (select auth.uid())
            )
        )
        WITH CHECK (
            exists (
                select 1 from public.form_enhancements
                join public.workspace_members on workspace_members.workspace_id = form_enhancements.workspace_id
                where form_enhancements.form_id = forms.id
                and workspace_members.user_id = (select auth.uid())
            )
        );
    END IF;
END $$;

-- PAYMENTS (Safe check)
DO $$
DECLARE
    has_user_id boolean;
BEGIN
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'payments') THEN
        SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payments' AND column_name = 'user_id') INTO has_user_id;

        IF has_user_id THEN
            RAISE NOTICE 'Fixing RLS policy on public.payments...';
            DROP POLICY IF EXISTS "Users can view their own payments" ON public.payments;
            
            CREATE POLICY "Users can view their own payments" ON public.payments
            FOR SELECT
            TO authenticated
            USING (user_id = (select auth.uid()));
        END IF;
    END IF;
END $$;
