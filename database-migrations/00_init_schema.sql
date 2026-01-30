-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Forms Table
CREATE TABLE IF NOT EXISTS forms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID,
  original_url TEXT,
  beautified_url TEXT,
  title TEXT,
  description TEXT,
  action_url TEXT,
  total_questions INTEGER,
  theme TEXT,
  sections JSONB,
  intro_page JSONB,
  is_anonymous BOOLEAN DEFAULT FALSE,
  is_archived BOOLEAN DEFAULT FALSE,
  requires_login BOOLEAN DEFAULT FALSE,
  expires_at TIMESTAMPTZ,
  is_watermark_removed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Questions Table
CREATE TABLE IF NOT EXISTS questions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  form_id UUID REFERENCES forms(id) ON DELETE CASCADE,
  title TEXT,
  type TEXT,
  options JSONB,
  required BOOLEAN DEFAULT FALSE,
  order_index INTEGER,
  field_name TEXT,
  section_id TEXT,
  description TEXT,
  grid_columns JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Responses Table
CREATE TABLE IF NOT EXISTS responses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  form_id UUID REFERENCES forms(id) ON DELETE CASCADE,
  question_id TEXT,
  value TEXT,
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Users Table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE,
  first_name TEXT,
  last_name TEXT,
  profile_image_url TEXT,
  subscription_tier TEXT DEFAULT 'free',
  subscription_status TEXT,
  paddle_customer_id TEXT,
  paddle_subscription_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Guest Links Table
CREATE TABLE IF NOT EXISTS guest_links (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  form_id UUID REFERENCES forms(id) ON DELETE CASCADE,
  token TEXT UNIQUE,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Analytics Events Table
CREATE TABLE IF NOT EXISTS analytics_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  form_id UUID REFERENCES forms(id) ON DELETE CASCADE,
  session_id TEXT,
  event_type TEXT NOT NULL,
  step_index INTEGER,
  question_id TEXT,
  metadata JSONB,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_form_id ON analytics_events(form_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_timestamp ON analytics_events(timestamp);

-- Legacy Analytics Table (fallback)
CREATE TABLE IF NOT EXISTS analytics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  form_id UUID REFERENCES forms(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  user_id UUID,
  anonymous_id TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_form_id ON analytics(form_id);
CREATE INDEX IF NOT EXISTS idx_analytics_created_at ON analytics(created_at);

-- Enable Row Level Security
ALTER TABLE forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE guest_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics ENABLE ROW LEVEL SECURITY;

-- Forms policies
CREATE POLICY forms_select_own ON forms
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY forms_insert_own ON forms
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY forms_update_own ON forms
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY forms_delete_own ON forms
  FOR DELETE USING (auth.uid() = user_id);

-- Questions policies
CREATE POLICY questions_select_own ON questions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM forms
      WHERE forms.id = questions.form_id
      AND forms.user_id = auth.uid()
    )
  );

CREATE POLICY questions_insert_own ON questions
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM forms
      WHERE forms.id = questions.form_id
      AND forms.user_id = auth.uid()
    )
  );

CREATE POLICY questions_update_own ON questions
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM forms
      WHERE forms.id = questions.form_id
      AND forms.user_id = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM forms
      WHERE forms.id = questions.form_id
      AND forms.user_id = auth.uid()
    )
  );

CREATE POLICY questions_delete_own ON questions
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM forms
      WHERE forms.id = questions.form_id
      AND forms.user_id = auth.uid()
    )
  );

-- Users policies
CREATE POLICY users_select_own ON users
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY users_insert_own ON users
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY users_update_own ON users
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Guest links policies
CREATE POLICY guest_links_select_own ON guest_links
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM forms
      WHERE forms.id = guest_links.form_id
      AND forms.user_id = auth.uid()
    )
  );

CREATE POLICY guest_links_insert_own ON guest_links
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM forms
      WHERE forms.id = guest_links.form_id
      AND forms.user_id = auth.uid()
    )
  );

CREATE POLICY guest_links_delete_own ON guest_links
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM forms
      WHERE forms.id = guest_links.form_id
      AND forms.user_id = auth.uid()
    )
  );

-- Analytics policies
CREATE POLICY analytics_events_select_own ON analytics_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM forms
      WHERE forms.id = analytics_events.form_id
      AND forms.user_id = auth.uid()
    )
  );

CREATE POLICY analytics_select_own ON analytics
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM forms
      WHERE forms.id = analytics.form_id
      AND forms.user_id = auth.uid()
    )
  );
