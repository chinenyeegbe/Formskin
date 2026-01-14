import { Hono } from "hono";
import { supabaseAdmin } from "./supabase";
import { requireAuth, optionalAuth, type HonoVariables } from "./auth";
import { nanoid } from "nanoid";
import { z } from "zod";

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

    const transformedForms = (forms || []).map((form: any) => ({
      id: form.id,
      userId: form.user_id,
      title: form.title,
      description: form.description,
      originalUrl: form.original_url,
      beautifiedUrl: form.beautified_url,
      actionUrl: form.action_url,
      totalQuestions: form.total_questions,
      theme: form.theme,
      sections: form.sections,
      introPage: form.intro_page,
      isAnonymous: form.is_anonymous,
      isArchived: form.is_archived,
      requiresLogin: form.requires_login,
      expiresAt: form.expires_at,
      createdAt: form.created_at,
      updatedAt: form.updated_at,
    }));

    return c.json(transformedForms);
  } catch (error: any) {
    console.error('Get forms error:', error);
    return c.json({ error: 'Failed to fetch forms' }, 500);
  }
});

// Get form count and check limit
app.get('/api/forms/limit', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const userId = user.id;

    const { data: payment } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('user_id', userId)
      .single();

    const isPremium = payment?.is_premium || false;
    const limit = isPremium ? 999999 : 3;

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

// Create or update form
app.post('/api/forms/save', optionalAuth, async (c) => {
  try {
    const json = await c.req.json();
    const body = createFormSchema.parse(json);
    const user = c.get('user');
    const userId = user?.id;
    const isAnonymous = !userId;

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
          return c.json({
            error: 'FREE_LIMIT_REACHED',
            message: 'You have reached the free tier limit of 3 forms. Please upgrade to create more.'
          }, 403);
        }
      }
    }

    const beautifiedUrl = `/form/${nanoid(10)}`;
    const expiresAt = isAnonymous
      ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      : null;

    const formData = {
      user_id: userId || null,
      original_url: body.originalUrl,
      beautified_url: beautifiedUrl,
      title: body.title || 'Untitled Form',
      description: body.description,
      action_url: body.actionUrl,
      total_questions: body.totalQuestions || 0,
      theme: body.theme || 'indigo',
      sections: body.sections,
      intro_page: body.introPage,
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

    return c.json({
      ...form,
      expiresAt: isAnonymous ? expiresAt : null,
    });
  } catch (error: any) {
    console.error('Save form error:', error);
    if (error instanceof z.ZodError) return c.json({ error: 'Invalid form data' }, 400);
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
    if (!data) return c.json({ error: 'Form not found or unauthorized' }, 404);

    return c.json(data);
  } catch (error: any) {
    console.error('Archive form error:', error);
    return c.json({ error: 'Failed to archive form' }, 500);
  }
});

// Get form by ID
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
    if (!form) return c.json({ error: 'Form not found' }, 404);
    if (form.is_archived) return c.json({ error: 'FORM_ARCHIVED', message: 'This form has been archived' }, 410);

    if (form.is_anonymous) {
      if (new Date() > new Date(new Date(form.created_at).getTime() + 24 * 60 * 60 * 1000)) {
        await supabaseAdmin.from('forms').update({ is_archived: true }).eq('id', id);
        return c.json({ error: 'FORM_EXPIRED', message: 'This anonymous form has expired' }, 410);
      }
    }

    if (form.user_id && (!user || form.user_id !== user.id)) {
      return c.json({ error: 'Unauthorized to view this form' }, 403);
    }

    return c.json(form);
  } catch (error: any) {
    console.error('Get form by ID error:', error);
    return c.json({ error: 'Failed to fetch form' }, 500);
  }
});

// Initialize payment
app.post('/api/payments/initialize', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const userId = user.id;

    const { data: existing } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (existing) return c.json(existing);

    const { data, error } = await supabaseAdmin
      .from('payments')
      .insert({ user_id: userId, is_premium: false, plan: 'free', status: 'active' })
      .select()
      .single();

    if (error) throw error;
    return c.json(data);
  } catch (error: any) {
    console.error('Initialize payment error:', error);
    return c.json({ error: 'Failed to initialize payment' }, 500);
  }
});

export default app;
