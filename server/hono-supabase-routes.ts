import { Hono } from "hono";
import { supabaseAdmin } from "./supabase.js";
import { requireAuth, optionalAuth, type HonoVariables } from "./hono-auth.js";
import { nanoid } from "nanoid";
import { z } from "zod";
import { sendFormArchivedEmail } from "./utils/email.js";

const app = new Hono<{ Variables: HonoVariables }>();

// Form creation/update schemas
const createFormSchema = z.object({
  originalUrl: z.string().url(),
  title: z.string().optional(),
  description: z.string().optional(),
  actionUrl: z.string().optional(),
  totalQuestions: z.number().optional(),
  theme: z.string().optional(),
  sections: z.any().optional(),
  introPage: z.any().optional(),
});

// Get current user's forms
app.get('/api/forms/my-forms', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const userId = user.id;

    const { data: forms, error } = await supabaseAdmin
      .from('forms')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return c.json(forms || []);
  } catch (error: any) {
    console.error('Get forms error:', error);
    return c.json({ error: 'Failed to fetch forms' }, 500);
  }
});

// Get form count and check limit (for free tier)
app.get('/api/forms/limit', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const userId = user.id;

    // Get user's payment status
    const { data: payment } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('user_id', userId)
      .single();

    const isPremium = payment?.is_premium || false;
    const limit = isPremium ? 999999 : 3; // Unlimited for premium, 3 for free

    // Count non-archived forms
    const { count, error } = await supabaseAdmin
      .from('forms')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_archived', false);

    if (error) throw error;

    const formCount = count || 0;

    return c.json({
      formCount,
      limit,
      isPremium,
      canCreateMore: formCount < limit,
    });
  } catch (error: any) {
    console.error('Get form limit error:', error);
    return c.json({ error: 'Failed to check form limit' }, 500);
  }
});

// Create or update form in Supabase
app.post('/api/forms/save', optionalAuth, async (c) => {
  try {
    const body = await c.req.json();
    const parsedBody = createFormSchema.parse(body);
    const user = c.get('user');
    const userId = user?.id;
    const isAnonymous = !userId;

    // If authenticated, check form limit
    if (userId) {
      const { data: payment } = await supabaseAdmin
        .from('payments')
        .select('*')
        .eq('user_id', userId)
        .single();

      const isPremium = payment?.is_premium || false;

      if (!isPremium) {
        const { count } = await supabaseAdmin
          .from('forms')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('is_archived', false);

        if ((count || 0) >= 3) {
          // Auto-archive the oldest active form
          const { data: oldestForms } = await supabaseAdmin
            .from('forms')
            .select('id, title')
            .eq('user_id', userId)
            .eq('is_archived', false)
            .order('created_at', { ascending: true })
            .limit(1);

          if (oldestForms && oldestForms.length > 0) {
            const oldestForm = oldestForms[0];
            await supabaseAdmin
              .from('forms')
              .update({ is_archived: true, archived_at: new Date().toISOString() })
              .eq('id', oldestForm.id);

            // Send notification email
            if (user?.email) {
              await sendFormArchivedEmail(user.email, oldestForm.title || 'Untitled Form');
            }
          }
        }
      }
    }

    // Generate unique beautified URL
    const beautifiedUrl = `/form/${nanoid(10)}`;

    // Calculate expiry for anonymous forms (24 hours)
    const expiresAt = isAnonymous
      ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      : null;

    const formData = {
      user_id: userId || null,
      original_url: parsedBody.originalUrl,
      beautified_url: beautifiedUrl,
      title: parsedBody.title || 'Untitled Form',
      description: parsedBody.description,
      action_url: parsedBody.actionUrl,
      total_questions: parsedBody.totalQuestions || 0,
      theme: parsedBody.theme || 'indigo',
      sections: parsedBody.sections,
      intro_page: parsedBody.introPage,
      is_anonymous: isAnonymous,
      is_archived: false,
      expires_at: expiresAt,
    };

    const { data: form, error } = await supabaseAdmin
      .from('forms')
      .insert(formData)
      .select()
      .single();

    if (error) throw error;

    // Create form claim for ownership attribution
    if (userId && form) {
      try {
        await supabaseAdmin
          .from('form_claims')
          .insert({
            form_id: form.id,
            claimed_by_user_id: userId,
            workspace_id: null,
            claim_status: 'approved',
            claimed_at: new Date()
          });
      } catch (claimErr) {
        console.warn('Failed to create form claim:', claimErr);
      }
    }

    return c.json({
      ...form,
      expiresAt: isAnonymous ? expiresAt : null,
    });
  } catch (error: any) {
    console.error('Save form error:', error);

    if (error instanceof z.ZodError) {
      return c.json({ error: 'Invalid form data' }, 400);
    }

    return c.json({ error: 'Failed to save form' }, 500);
  }
});

// Archive a form
app.post('/api/forms/:id/archive', requireAuth, async (c) => {
  try {
    const id = c.req.param('id');
    const user = c.get('user');
    const userId = user.id;

    const { data, error } = await supabaseAdmin
      .from('forms')
      .update({ is_archived: true, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) throw error;

    if (!data) {
      return c.json({ error: 'Form not found or unauthorized' }, 404);
    }

    return c.json(data);
  } catch (error: any) {
    console.error('Archive form error:', error);
    return c.json({ error: 'Failed to archive form' }, 500);
  }
});

// Get form by ID (authenticated or public)
app.get('/api/forms/by-id/:id', optionalAuth, async (c) => {
  try {
    const id = c.req.param('id');
    const user = c.get('user');

    const { data: form, error } = await supabaseAdmin
      .from('forms')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;

    if (!form) {
      return c.json({ error: 'Form not found' }, 404);
    }

    // Check if archived
    if (form.is_archived) {
      return c.json({ error: 'FORM_ARCHIVED', message: 'This form has been archived' }, 410);
    }

    // Check if anonymous form expired
    if (form.is_anonymous) {
      const createdAt = new Date(form.created_at);
      const expiryTime = new Date(createdAt.getTime() + 24 * 60 * 60 * 1000);

      if (new Date() > expiryTime) {
        // Auto-archive expired anonymous form
        await supabaseAdmin
          .from('forms')
          .update({ is_archived: true })
          .eq('id', id);

        return c.json({ error: 'FORM_EXPIRED', message: 'This anonymous form has expired' }, 410);
      }
    }

    // Check authorization for private forms
    if (form.user_id && (!user || form.user_id !== user.id)) {
      return c.json({ error: 'Unauthorized to view this form' }, 403);
    }

    return c.json(form);
  } catch (error: any) {
    console.error('Get form by ID error:', error);
    return c.json({ error: 'Failed to fetch form' }, 500);
  }
});

// Initialize payment record for user
app.post('/api/payments/initialize', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const userId = user.id;

    // Check if payment record exists
    const { data: existing } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (existing) {
      return c.json(existing);
    }

    // Create new payment record
    const { data, error } = await supabaseAdmin
      .from('payments')
      .insert({
        user_id: userId,
        is_premium: false,
        plan: 'free',
        status: 'active',
      })
      .select()
      .single();

    if (error) throw error;

    return c.json(data);
  } catch (error: any) {
    console.error('Initialize payment error:', error);
    return c.json({ error: 'Failed to initialize payment' }, 500);
  }
});

// Archive/unarchive a form
app.patch('/api/forms/:id/archive', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const formId = c.req.param('id');
    const { is_archived } = await c.req.json();

    const { data, error } = await supabaseAdmin
      .from('forms')
      .update({ is_archived })
      .eq('id', formId)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) throw error;
    return c.json({ success: true, data });
  } catch (error: any) {
    console.error('Archive form error:', error);
    return c.json({ error: 'Failed to update form' }, 500);
  }
});

// Get aggregated stats for all user's forms
app.get('/api/forms/all-stats', requireAuth, async (c) => {
  try {
    const user = c.get('user');

    // First get user's form IDs
    const { data: forms, error: formsError } = await supabaseAdmin
      .from('forms')
      .select('id')
      .eq('user_id', user.id);

    if (formsError) throw formsError;
    if (!forms || forms.length === 0) return c.json({});

    const formIds = forms.map(f => f.id);

    // Get all form events for these forms
    const { data: events, error: eventsError } = await supabaseAdmin
      .from('form_events')
      .select('form_id, event_type, session_id')
      .in('form_id', formIds);

    if (eventsError) throw eventsError;

    // Aggregate stats per form
    const statsMap: Record<string, { sessions: Set<string>; submissions: number }> = {};

    for (const fid of formIds) {
      statsMap[fid] = { sessions: new Set(), submissions: 0 };
    }

    for (const event of (events || [])) {
      if (!event.form_id || !statsMap[event.form_id]) continue;
      const s = statsMap[event.form_id];

      if (event.session_id) {
        s.sessions.add(event.session_id);
      }
      if (event.event_type === 'submit') {
        s.submissions++;
      }
    }

    // Convert to response format
    const result: Record<string, { sessions: number; submissions: number; completionRate: number }> = {};
    for (const [fid, s] of Object.entries(statsMap)) {
      const sessionCount = s.sessions.size;
      result[fid] = {
        sessions: sessionCount,
        submissions: s.submissions,
        completionRate: sessionCount > 0 ? Math.round((s.submissions / sessionCount) * 100) : 0,
      };
    }

    return c.json(result);
  } catch (error: any) {
    console.error('Get all stats error:', error);
    return c.json({ error: 'Failed to fetch stats' }, 500);
  }
});

// ── Subscription & Account ──────────────────────────────────

// Get subscription status
app.get('/api/subscription/status', requireAuth, async (c) => {
  try {
    const user = c.get('user');

    const { data: payment } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('user_id', user.id)
      .single();

    return c.json({
      tier: payment?.is_premium ? (payment.plan || 'starter') : 'free',
      isPremium: payment?.is_premium || false,
      status: payment?.status || 'active',
      currentPeriodEnd: payment?.current_period_end || null,
      paddleCustomerId: payment?.paddle_customer_id || null,
    });
  } catch (error: any) {
    // No payment record = free tier
    return c.json({
      tier: 'free',
      isPremium: false,
      status: 'active',
      currentPeriodEnd: null,
      paddleCustomerId: null,
    });
  }
});

// Get user profile
app.get('/api/account/profile', requireAuth, async (c) => {
  try {
    const user = c.get('user');

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    return c.json({
      profile: {
        email: profile?.email || user.email,
        fullName: profile?.full_name || null,
        avatarUrl: profile?.avatar_url || null,
        createdAt: profile?.created_at || null,
      }
    });
  } catch (error: any) {
    return c.json({
      profile: {
        email: c.get('user').email,
        fullName: null,
        avatarUrl: null,
        createdAt: null,
      }
    });
  }
});

// Update user profile
app.patch('/api/account/profile', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const { fullName } = await c.req.json();

    const { error } = await supabaseAdmin
      .from('profiles')
      .update({ full_name: fullName })
      .eq('id', user.id);

    if (error) throw error;
    return c.json({ success: true });
  } catch (error: any) {
    console.error('Update profile error:', error);
    return c.json({ error: 'Failed to update profile' }, 500);
  }
});

// Get form owner tier (for watermark logic on public form display)
app.get('/api/forms/:id/tier', async (c) => {
  try {
    const formId = c.req.param('id');

    // Get form owner
    const { data: form } = await supabaseAdmin
      .from('forms')
      .select('user_id, is_anonymous')
      .eq('id', formId)
      .single();

    if (!form) return c.json({ isPremium: false, isAnonymous: true });
    if (form.is_anonymous || !form.user_id) return c.json({ isPremium: false, isAnonymous: true });

    // Check owner's payment status
    const { data: payment } = await supabaseAdmin
      .from('payments')
      .select('is_premium')
      .eq('user_id', form.user_id)
      .single();

    return c.json({
      isPremium: payment?.is_premium || false,
      isAnonymous: false,
    });
  } catch (error: any) {
    return c.json({ isPremium: false, isAnonymous: true });
  }
});

export default app;
