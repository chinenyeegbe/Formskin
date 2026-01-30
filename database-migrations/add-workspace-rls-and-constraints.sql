ALTER TABLE public.forms
  ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archived_at timestamp without time zone;

ALTER TABLE public.form_enhancements
  ADD COLUMN IF NOT EXISTS deleted_at timestamp without time zone;

ALTER TABLE public.workspace_members
  ADD COLUMN IF NOT EXISTS updated_at timestamp without time zone NOT NULL DEFAULT now();

ALTER TABLE public.workspaces
  ADD COLUMN IF NOT EXISTS updated_at timestamp without time zone NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS forms_external_provider_form_id_unique
  ON public.forms (external_provider, external_form_id);

CREATE UNIQUE INDEX IF NOT EXISTS workspace_members_workspace_user_unique
  ON public.workspace_members (workspace_id, user_id);

CREATE UNIQUE INDEX IF NOT EXISTS form_enhancements_form_workspace_unique
  ON public.form_enhancements (form_id, workspace_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS form_events_form_enhancement_created_at_idx
  ON public.form_events (form_enhancement_id, created_at);

CREATE INDEX IF NOT EXISTS form_claims_form_status_idx
  ON public.form_claims (form_id, claim_status);

CREATE INDEX IF NOT EXISTS form_enhancements_workspace_status_idx
  ON public.form_enhancements (workspace_id, status);

CREATE INDEX IF NOT EXISTS workspace_members_user_idx
  ON public.workspace_members (user_id);

CREATE INDEX IF NOT EXISTS forms_last_seen_idx
  ON public.forms (last_seen_at);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'form_enhancements_status_check'
  ) THEN
    ALTER TABLE public.form_enhancements
      ADD CONSTRAINT form_enhancements_status_check
      CHECK (status IN ('active', 'archived', 'disabled'));
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'form_claims_status_check'
  ) THEN
    ALTER TABLE public.form_claims
      ADD CONSTRAINT form_claims_status_check
      CHECK (claim_status IN ('pending', 'approved', 'rejected', 'expired'));
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'workspace_members_role_check'
  ) THEN
    ALTER TABLE public.workspace_members
      ADD CONSTRAINT workspace_members_role_check
      CHECK (role IN ('owner', 'admin', 'editor', 'viewer'));
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'form_events_type_check'
  ) THEN
    ALTER TABLE public.form_events
      ADD CONSTRAINT form_events_type_check
      CHECK (event_type IN ('page_view', 'view_question', 'drop_off', 'submit'));
  END IF;
END$$;

ALTER TABLE public.automation_hooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_enhancements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.themes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS workspaces_select ON public.workspaces;
DROP POLICY IF EXISTS workspaces_insert ON public.workspaces;
DROP POLICY IF EXISTS workspaces_update ON public.workspaces;
DROP POLICY IF EXISTS workspaces_delete ON public.workspaces;

CREATE POLICY workspaces_select ON public.workspaces
  FOR SELECT USING (
    auth.uid() = owner_user_id
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = workspaces.id
        AND wm.user_id = auth.uid()
    )
  );

CREATE POLICY workspaces_insert ON public.workspaces
  FOR INSERT WITH CHECK (auth.uid() = owner_user_id);

CREATE POLICY workspaces_update ON public.workspaces
  FOR UPDATE USING (auth.uid() = owner_user_id)
  WITH CHECK (auth.uid() = owner_user_id);

CREATE POLICY workspaces_delete ON public.workspaces
  FOR DELETE USING (auth.uid() = owner_user_id);

DROP POLICY IF EXISTS workspace_members_select ON public.workspace_members;
DROP POLICY IF EXISTS workspace_members_insert ON public.workspace_members;
DROP POLICY IF EXISTS workspace_members_update ON public.workspace_members;
DROP POLICY IF EXISTS workspace_members_delete ON public.workspace_members;

CREATE POLICY workspace_members_select ON public.workspace_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = workspace_members.workspace_id
        AND wm.user_id = auth.uid()
    )
  );

CREATE POLICY workspace_members_insert ON public.workspace_members
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = workspace_members.workspace_id
        AND w.owner_user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = workspace_members.workspace_id
        AND wm.user_id = auth.uid()
        AND wm.role IN ('owner', 'admin')
    )
  );

CREATE POLICY workspace_members_update ON public.workspace_members
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = workspace_members.workspace_id
        AND w.owner_user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = workspace_members.workspace_id
        AND wm.user_id = auth.uid()
        AND wm.role IN ('owner', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = workspace_members.workspace_id
        AND w.owner_user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = workspace_members.workspace_id
        AND wm.user_id = auth.uid()
        AND wm.role IN ('owner', 'admin')
    )
  );

CREATE POLICY workspace_members_delete ON public.workspace_members
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = workspace_members.workspace_id
        AND w.owner_user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = workspace_members.workspace_id
        AND wm.user_id = auth.uid()
        AND wm.role IN ('owner', 'admin')
    )
  );

DROP POLICY IF EXISTS profiles_select ON public.profiles;
DROP POLICY IF EXISTS profiles_insert ON public.profiles;
DROP POLICY IF EXISTS profiles_update ON public.profiles;

CREATE POLICY profiles_select ON public.profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY profiles_insert ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS forms_select ON public.forms;
DROP POLICY IF EXISTS forms_insert ON public.forms;
DROP POLICY IF EXISTS forms_update ON public.forms;
DROP POLICY IF EXISTS forms_delete ON public.forms;

CREATE POLICY forms_select ON public.forms
  FOR SELECT USING (
    EXISTS (
      SELECT 1
      FROM public.form_enhancements fe
      JOIN public.workspaces w ON w.id = fe.workspace_id
      WHERE fe.form_id = forms.id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
          )
        )
    )
  );

CREATE POLICY forms_insert ON public.forms
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY forms_update ON public.forms
  FOR UPDATE USING (
    EXISTS (
      SELECT 1
      FROM public.form_enhancements fe
      JOIN public.workspaces w ON w.id = fe.workspace_id
      WHERE fe.form_id = forms.id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.form_enhancements fe
      JOIN public.workspaces w ON w.id = fe.workspace_id
      WHERE fe.form_id = forms.id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  );

CREATE POLICY forms_delete ON public.forms
  FOR DELETE USING (
    EXISTS (
      SELECT 1
      FROM public.form_enhancements fe
      JOIN public.workspaces w ON w.id = fe.workspace_id
      WHERE fe.form_id = forms.id
        AND w.owner_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS form_enhancements_select ON public.form_enhancements;
DROP POLICY IF EXISTS form_enhancements_insert ON public.form_enhancements;
DROP POLICY IF EXISTS form_enhancements_update ON public.form_enhancements;
DROP POLICY IF EXISTS form_enhancements_delete ON public.form_enhancements;

CREATE POLICY form_enhancements_select ON public.form_enhancements
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = form_enhancements.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
          )
        )
    )
  );

CREATE POLICY form_enhancements_insert ON public.form_enhancements
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = form_enhancements.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  );

CREATE POLICY form_enhancements_update ON public.form_enhancements
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = form_enhancements.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = form_enhancements.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  );

CREATE POLICY form_enhancements_delete ON public.form_enhancements
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = form_enhancements.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  );

DROP POLICY IF EXISTS form_events_select ON public.form_events;
DROP POLICY IF EXISTS form_events_insert ON public.form_events;

CREATE POLICY form_events_select ON public.form_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1
      FROM public.form_enhancements fe
      JOIN public.workspaces w ON w.id = fe.workspace_id
      WHERE fe.id = form_events.form_enhancement_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
          )
        )
    )
  );

CREATE POLICY form_events_insert ON public.form_events
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS form_claims_select ON public.form_claims;
DROP POLICY IF EXISTS form_claims_insert ON public.form_claims;
DROP POLICY IF EXISTS form_claims_update ON public.form_claims;
DROP POLICY IF EXISTS form_claims_delete ON public.form_claims;

CREATE POLICY form_claims_select ON public.form_claims
  FOR SELECT USING (
    claimed_by_user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = form_claims.workspace_id
        AND wm.user_id = auth.uid()
    )
  );

CREATE POLICY form_claims_insert ON public.form_claims
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = form_claims.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  );

CREATE POLICY form_claims_update ON public.form_claims
  FOR UPDATE USING (
    claimed_by_user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = form_claims.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  )
  WITH CHECK (
    claimed_by_user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = form_claims.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  );

CREATE POLICY form_claims_delete ON public.form_claims
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = form_claims.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  );

DROP POLICY IF EXISTS automation_hooks_select ON public.automation_hooks;
DROP POLICY IF EXISTS automation_hooks_insert ON public.automation_hooks;
DROP POLICY IF EXISTS automation_hooks_update ON public.automation_hooks;
DROP POLICY IF EXISTS automation_hooks_delete ON public.automation_hooks;

CREATE POLICY automation_hooks_select ON public.automation_hooks
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = automation_hooks.workspace_id
        AND wm.user_id = auth.uid()
    )
  );

CREATE POLICY automation_hooks_insert ON public.automation_hooks
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = automation_hooks.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
    AND EXISTS (
      SELECT 1 FROM public.form_enhancements fe
      WHERE fe.id = automation_hooks.form_enhancement_id
        AND fe.workspace_id = automation_hooks.workspace_id
    )
  );

CREATE POLICY automation_hooks_update ON public.automation_hooks
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = automation_hooks.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = automation_hooks.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
    AND EXISTS (
      SELECT 1 FROM public.form_enhancements fe
      WHERE fe.id = automation_hooks.form_enhancement_id
        AND fe.workspace_id = automation_hooks.workspace_id
    )
  );

CREATE POLICY automation_hooks_delete ON public.automation_hooks
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = automation_hooks.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  );

DROP POLICY IF EXISTS themes_select ON public.themes;
DROP POLICY IF EXISTS themes_insert ON public.themes;
DROP POLICY IF EXISTS themes_update ON public.themes;
DROP POLICY IF EXISTS themes_delete ON public.themes;

CREATE POLICY themes_select ON public.themes
  FOR SELECT USING (
    workspace_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = themes.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
          )
        )
    )
  );

CREATE POLICY themes_insert ON public.themes
  FOR INSERT WITH CHECK (
    (workspace_id IS NULL AND auth.role() = 'service_role')
    OR EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = themes.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  );

CREATE POLICY themes_update ON public.themes
  FOR UPDATE USING (
    (workspace_id IS NULL AND auth.role() = 'service_role')
    OR EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = themes.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  )
  WITH CHECK (
    (workspace_id IS NULL AND auth.role() = 'service_role')
    OR EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = themes.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  );

CREATE POLICY themes_delete ON public.themes
  FOR DELETE USING (
    (workspace_id IS NULL AND auth.role() = 'service_role')
    OR EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = themes.workspace_id
        AND (
          w.owner_user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.workspace_members wm
            WHERE wm.workspace_id = w.id
              AND wm.user_id = auth.uid()
              AND wm.role IN ('owner', 'admin')
          )
        )
    )
  );
