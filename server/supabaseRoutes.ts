import { Hono } from "hono";
import { supabaseAdmin } from "./supabase";
import { requireAuth, optionalAuth, type HonoVariables } from "./auth";
import { z } from "zod";
import { waitlistRequestSchema } from "../shared/schema";

const app = new Hono<{ Variables: HonoVariables }>();

import { customAlphabet } from 'nanoid';

const nanoid = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', 7);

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

import { subDays, format, startOfDay, eachDayOfInterval } from 'date-fns';

app.get('/api/dashboard/summary', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const userId = user.id;

    const { data: forms, error: formsError } = await supabaseAdmin
      .from('forms')
      .select('id, title, is_archived')
      .eq('user_id', userId)
      .eq('is_archived', false);

    if (formsError) throw formsError;

    const formIds = (forms || []).map((form: any) => form.id);
    const totalLinks = formIds.length;
    const formTitleById = new Map<string, string>();
    (forms || []).forEach((form: any) => {
      formTitleById.set(form.id, form.title || 'Untitled Form');
    });

    if (formIds.length === 0) {
      return c.json({
        success: true,
        data: {
          totals: {
            totalLinks,
            totalSessions: 0,
            totalViews: 0,
            totalSubmissions: 0,
            completionRate: 0,
            clickThroughRate: 0
          },
          recentActivity: [],
          chartData: [],
          formStats: {}
        }
      });
    }

    // 1. Fetch Analytics Events (Views)
    // We increase limit to get better stats, but still capped
    let events: Array<{ formId: string; eventType: string; sessionId?: string; timestamp: string }> = [];

    const { data: analyticsEvents, error: analyticsError } = await supabaseAdmin
      .from('analytics_events')
      .select('form_id, event_type, session_id, timestamp, created_at')
      .in('form_id', formIds)
      .order('timestamp', { ascending: false })
      .limit(10000);

    if (!analyticsError) {
      events = (analyticsEvents || []).map((evt: any) => ({
        formId: evt.form_id,
        eventType: evt.event_type,
        sessionId: evt.session_id,
        timestamp: evt.timestamp || evt.created_at
      }));
    } else {
      // Fallback to legacy table
      const { data: legacyEvents, error: legacyError } = await supabaseAdmin
        .from('analytics')
        .select('form_id, event, anonymous_id, created_at')
        .in('form_id', formIds)
        .order('created_at', { ascending: false })
        .limit(10000);

      if (!legacyError) {
        events = (legacyEvents || []).map((evt: any) => ({
          formId: evt.form_id,
          eventType: evt.event,
          sessionId: evt.anonymous_id,
          timestamp: evt.created_at
        }));
      }
    }

    // 2. Derive Submissions from Analytics Events ('submit')
    const totalSubmissions = events.filter(e => e.eventType === 'submit').length;

    // 3. Process Data for Aggregates
    const sessionSet = new Set<string>();
    let totalViews = 0;
    
    // Per-form stats
    const formStats: Record<string, { views: number; submissions: number }> = {};
    formIds.forEach(id => {
        formStats[id] = { views: 0, submissions: 0 };
    });

    // Count Submissions per form
    events.forEach((evt) => {
      if (evt.eventType === 'submit' && evt.formId && formStats[evt.formId]) {
        formStats[evt.formId].submissions++;
      }
    });

    // Count Views per form & Global Totals
    events.forEach((evt) => {
      if (evt.sessionId) {
        sessionSet.add(evt.sessionId);
      }
      if (evt.eventType === 'page_view') {
        totalViews += 1;
        if (formStats[evt.formId]) {
            formStats[evt.formId].views++;
        }
      }
    });

    const totalSessions = sessionSet.size;
    const completionRate = totalSessions > 0 ? Number(((totalSubmissions / totalSessions) * 100).toFixed(1)) : 0;
    const clickThroughRate = totalViews > 0 ? Number(((totalSubmissions / totalViews) * 100).toFixed(1)) : 0;

    // 4. Generate Chart Data (Last 30 Days)
    const now = new Date();
    const thirtyDaysAgo = subDays(now, 30);
    const days = eachDayOfInterval({ start: thirtyDaysAgo, end: now });
    
    const chartData = days.map(day => {
        const dateStr = format(day, 'MMM dd');
        const dayStart = startOfDay(day);
        const dayEnd = new Date(dayStart);
        dayEnd.setHours(23, 59, 59, 999);
        
        // Count views for this day
        const dayViews = events.filter(e => {
            const t = new Date(e.timestamp);
            return e.eventType === 'page_view' && t >= dayStart && t <= dayEnd;
        }).length;
        
        // Count submissions for this day
        const daySubmissions = events.filter(e => {
            const t = new Date(e.timestamp);
            return e.eventType === 'submit' && t >= dayStart && t <= dayEnd;
        }).length;
        
        return {
            date: dateStr,
            views: dayViews,
            submissions: daySubmissions
        };
    });

    // 5. Recent Activity
    const recentActivity = events.slice(0, 12).map((evt) => ({
      formId: evt.formId,
      formTitle: formTitleById.get(evt.formId) || 'Untitled Form',
      eventType: evt.eventType,
      timestamp: evt.timestamp
    }));

    return c.json({
      success: true,
      data: {
        totals: {
          totalLinks,
          totalSessions,
          totalViews,
          totalSubmissions,
          completionRate,
          clickThroughRate
        },
        recentActivity,
        chartData,
        formStats
      }
    });
  } catch (error: any) {
    console.error('Dashboard summary error:', error);
    return c.json({ success: false, error: 'Failed to load dashboard summary' }, 500);
  }
});

// Get form count and check limit
app.get('/api/forms/limit', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const userId = user.id;

    // Check user subscription status directly from users table
    const { data: userData, error: userError } = await supabaseAdmin
      .from('users')
      .select('subscription_tier, subscription_status')
      .eq('id', userId)
      .single();

    if (userError) throw userError;

    const tier = userData?.subscription_tier || 'free';
    const status = userData?.subscription_status || 'active';
    
    // Tier 1 (Free) has limit of 3. Tier 2 (Starter) has unlimited.
    const isPremium = tier === 'starter' && status === 'active';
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
      tier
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

    let isWatermarkRemoved = false;

    if (userId) {
      const { data: userData } = await supabaseAdmin
        .from('users')
        .select('subscription_tier, subscription_status')
        .eq('id', userId)
        .single();

      const tier = userData?.subscription_tier || 'free';
      const status = userData?.subscription_status || 'active';
      const isPremium = tier === 'starter' && status === 'active';

      // Tier 2 (Starter) allows removing watermark
      if (isPremium) {
        isWatermarkRemoved = true; 
      } else {
        // Tier 1 (Free) check limit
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

    const expiresAt = isAnonymous
      ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      : null;

    const formData = {
      user_id: userId || null,
      original_url: body.originalUrl,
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
      is_watermark_removed: isWatermarkRemoved,
    };

    const { data: form, error } = await supabaseAdmin
      .from('forms')
      .insert(formData)
      .select()
      .single();

    if (error) throw error;

    let updatedForm;
    let updateError;
    let attempts = 0;

    while (attempts < 3) {
      const shortCode = nanoid();
      const beautifiedUrl = `/f/${shortCode}`;

      const result = await supabaseAdmin
        .from('forms')
        .update({ beautified_url: beautifiedUrl })
        .eq('id', form.id)
        .select()
        .single();

      updatedForm = result.data;
      updateError = result.error;

      if (!updateError && updatedForm) break;
      attempts++;
    }

    if (updateError || !updatedForm) throw updateError || new Error('Failed to update short link after multiple attempts');

    return c.json({
      ...updatedForm,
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

// Join Waitlist
app.post('/api/waitlist', async (c) => {
  try {
    const body = await c.req.json();
    const result = waitlistRequestSchema.safeParse(body);
    
    if (!result.success) {
      return c.json({ error: 'Invalid input' }, 400);
    }
    
    const { email, plan } = result.data;
    
    const { error } = await supabaseAdmin
      .from('waitlist_signups')
      .insert({ email, plan });
      
    if (error) {
      // If table doesn't exist or other error, log it
      console.error('Waitlist DB error:', error);
      // Fallback to success for user experience if it's just a duplicate
      if (error.code === '23505') {
         return c.json({ success: true, message: 'Already on waitlist' });
      }
      return c.json({ error: 'Failed to join waitlist' }, 500);
    }
    
    return c.json({ success: true });
  } catch (error: any) {
    console.error('Waitlist error:', error);
    return c.json({ error: 'Failed to join waitlist' }, 500);
  }
});

// Claim an anonymous form
const claimFormSchema = z.object({
  formId: z.string().uuid(),
});

app.post('/api/forms/claim', requireAuth, async (c) => {
  try {
    const user = c.get('user');
    const userId = user.id;
    const body = await c.req.json();
    const result = claimFormSchema.safeParse(body);

    if (!result.success) {
      return c.json({ error: 'Invalid input' }, 400);
    }

    const { formId } = result.data;

    // Check if form exists and is anonymous
    const { data: form, error: fetchError } = await supabaseAdmin
      .from('forms')
      .select('id, is_anonymous, user_id')
      .eq('id', formId)
      .single();

    if (fetchError || !form) {
      return c.json({ error: 'Form not found' }, 404);
    }

    if (!form.is_anonymous && form.user_id) {
      return c.json({ error: 'Form is already owned' }, 403);
    }

    // Check limit
    const { count } = await supabaseAdmin
      .from('forms')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_archived', false);

    const { data: userData } = await supabaseAdmin
      .from('users')
      .select('subscription_tier, subscription_status')
      .eq('id', userId)
      .single();

    const tier = userData?.subscription_tier || 'free';
    const status = userData?.subscription_status || 'active';
    const isPremium = tier === 'starter' && status === 'active';
    const limit = isPremium ? 999999 : 3;

    if (!isPremium && (count || 0) >= limit) {
      return c.json({ error: 'Form limit reached. Upgrade to claim more forms.' }, 403);
    }

    // Claim form
    const { error: updateError } = await supabaseAdmin
      .from('forms')
      .update({
        user_id: userId,
        is_anonymous: false,
        is_archived: false,
        updated_at: new Date().toISOString()
      })
      .eq('id', formId);

    if (updateError) {
      throw updateError;
    }

    return c.json({ success: true });
  } catch (error: any) {
    console.error('Claim form error:', error);
    return c.json({ error: 'Failed to claim form' }, 500);
  }
});

export default app;
