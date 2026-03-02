import type { Express, Request, Response } from "express";
import { supabaseAdmin } from "./supabase";
import { requireAuth, optionalAuth } from "./auth";
import { nanoid } from "nanoid";
import { z } from "zod";
import { sendFormArchivedEmail } from "./utils/email.js";
import { Paddle, Environment } from '@paddle/paddle-node-sdk';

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

export function setupSupabaseRoutes(app: Express) {

  // Get current user's forms
  app.get('/api/forms/my-forms', requireAuth, async (req: any, res: Response) => {
    try {
      const userId = req.user.id;

      const { data: forms, error } = await supabaseAdmin
        .from('forms')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const mappedForms = (forms || []).map((f: any) => ({
        ...f,
        isArchived: f.is_archived,
        isAnonymous: f.is_anonymous,
        beautifiedUrl: f.beautified_url,
        originalUrl: f.original_form_url || f.original_url,
        createdAt: f.created_at,
        updatedAt: f.last_seen_at || f.created_at
      }));

      res.json(mappedForms);
    } catch (error: any) {
      console.error('Get forms error:', error);
      res.status(500).json({ error: 'Failed to fetch forms' });
    }
  });

  // Get form count and check limit (for free tier)
  app.get('/api/forms/limit', requireAuth, async (req: any, res: Response) => {
    try {
      const userId = req.user.id;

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

      res.json({
        formCount,
        limit,
        isPremium,
        canCreateMore: formCount < limit,
      });
    } catch (error: any) {
      console.error('Get form limit error:', error);
      res.status(500).json({ error: 'Failed to check form limit' });
    }
  });

  // Create or update form in Supabase
  app.post('/api/forms/save', optionalAuth, async (req: any, res: Response) => {
    try {
      const body = createFormSchema.parse(req.body);
      const userId = req.user?.id;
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
              if (req.user?.email) {
                await sendFormArchivedEmail(req.user.email, oldestForm.title || 'Untitled Form');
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

      res.json({
        ...form,
        expiresAt: isAnonymous ? expiresAt : null,
      });
    } catch (error: any) {
      console.error('Save form error:', error);

      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'Invalid form data' });
      }

      res.status(500).json({ error: 'Failed to save form' });
    }
  });

  // Archive a form
  app.post('/api/forms/:id/archive', requireAuth, async (req: any, res: Response) => {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const { data, error } = await supabaseAdmin
        .from('forms')
        .update({ is_archived: true, updated_at: new Date().toISOString() })
        .eq('id', id)
        .eq('user_id', userId)
        .select()
        .single();

      if (error) throw error;

      if (!data) {
        return res.status(404).json({ error: 'Form not found or unauthorized' });
      }

      res.json(data);
    } catch (error: any) {
      console.error('Archive form error:', error);
      res.status(500).json({ error: 'Failed to archive form' });
    }
  });

  // Claim a form created while logged out
  app.post('/api/forms/claim', requireAuth, async (req: any, res: Response) => {
    try {
      const userId = req.user.id;
      const { formId } = req.body;

      if (!formId) {
        return res.status(400).json({ error: 'formId is required' });
      }

      // First check if the form exists
      const { data: form, error: fetchError } = await supabaseAdmin
        .from('forms')
        .select('user_id')
        .eq('id', formId)
        .single();

      if (fetchError || !form) {
        return res.status(404).json({ error: 'Form not found' });
      }

      if (form.user_id && form.user_id !== userId) {
        return res.status(403).json({ error: 'Form is already claimed by another user' });
      }

      // Update the form to belong to this user
      const { error: updateError } = await supabaseAdmin
        .from('forms')
        .update({ user_id: userId, is_anonymous: false })
        .eq('id', formId);

      if (updateError) throw updateError;

      // Optional: Add to form_claims table
      try {
        await supabaseAdmin.from('form_claims').insert({
          form_id: formId,
          claimed_by_user_id: userId,
          claim_status: 'approved',
          claimed_at: new Date()
        });
      } catch (err) {
        console.warn('Failed to insert form claim trail:', err);
      }

      res.json({ success: true, message: 'Form claimed successfully' });
    } catch (error: any) {
      console.error('Claim form error:', error);
      res.status(500).json({ error: 'Failed to claim form' });
    }
  });

  // Get form by ID (authenticated or public)
  app.get('/api/forms/by-id/:id', optionalAuth, async (req: any, res: Response) => {
    try {
      const { id } = req.params;

      const { data: form, error } = await supabaseAdmin
        .from('forms')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;

      if (!form) {
        return res.status(404).json({ error: 'Form not found' });
      }

      // Check if archived
      if (form.is_archived) {
        return res.status(410).json({ error: 'FORM_ARCHIVED', message: 'This form has been archived' });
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

          return res.status(410).json({ error: 'FORM_EXPIRED', message: 'This anonymous form has expired' });
        }
      }

      // Check authorization for private forms
      if (form.user_id && (!req.user || form.user_id !== req.user.id)) {
        return res.status(403).json({ error: 'Unauthorized to view this form' });
      }

      res.json(form);
    } catch (error: any) {
      console.error('Get form by ID error:', error);
      res.status(500).json({ error: 'Failed to fetch form' });
    }
  });

  // Initialize payment record for user
  app.post('/api/payments/initialize', requireAuth, async (req: any, res: Response) => {
    try {
      const userId = req.user.id;

      // Check if payment record exists
      const { data: existing } = await supabaseAdmin
        .from('payments')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (existing) {
        return res.json(existing);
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

      res.json(data);
    } catch (error: any) {
      console.error('Initialize payment error:', error);
      res.status(500).json({ error: 'Failed to initialize payment' });
    }
  });

  // ── Subscription & Account ──────────────────────────────────

  // Generate Customer Portal session URL for Manage Billing
  app.post('/api/billing/portal', requireAuth, async (req: any, res: Response) => {
    try {
      const { user } = req;
      const { data: payment } = await supabaseAdmin
        .from('payments')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (!payment?.paddle_customer_id) {
        return res.status(400).json({ error: 'No active subscription or customer record found.' });
      }

      if (!process.env.PADDLE_API_KEY && !process.env.PADDLE_SECRET_KEY) {
        console.error('Missing PADDLE_API_KEY or PADDLE_SECRET_KEY for Customer Portal Session');
        return res.status(500).json({ error: 'Server configuration error: Paddle API key not set.' });
      }

      const paddleApiKey = (process.env.PADDLE_API_KEY || process.env.PADDLE_SECRET_KEY) as string;
      const paddle = new Paddle(paddleApiKey, {
        environment: process.env.NODE_ENV === 'production' ? Environment.production : Environment.sandbox
      });

      const portalSession = await paddle.customerPortalSessions.create(
        payment.paddle_customer_id,
        payment.paddle_subscription_id ? [payment.paddle_subscription_id] : []
      );

      res.json({ url: portalSession.urls.general.overview });
    } catch (error: any) {
      console.error('Customer Portal Error:', error);
      res.status(500).json({ error: 'Failed to generate customer portal session' });
    }
  });

  // Get subscription status
  app.get('/api/subscription/status', requireAuth, async (req: any, res: Response) => {
    try {
      const { user } = req;

      const { data: payment } = await supabaseAdmin
        .from('payments')
        .select('*')
        .eq('user_id', user.id)
        .single();

      res.json({
        tier: payment?.is_premium ? (payment.plan || 'starter') : 'free',
        isPremium: payment?.is_premium || false,
        status: payment?.status || 'active',
        currentPeriodEnd: payment?.current_period_end || null,
        paddleCustomerId: payment?.paddle_customer_id || null,
      });
    } catch (error: any) {
      // No payment record = free tier
      res.json({
        tier: 'free',
        isPremium: false,
        status: 'active',
        currentPeriodEnd: null,
        paddleCustomerId: null,
      });
    }
  });

  // Get user profile
  app.get('/api/account/profile', requireAuth, async (req: any, res: Response) => {
    try {
      const { user } = req;

      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      res.json({
        profile: {
          email: profile?.email || user.email,
          fullName: profile?.full_name || null,
          avatarUrl: profile?.avatar_url || null,
          createdAt: profile?.created_at || null,
        }
      });
    } catch (error: any) {
      res.json({
        profile: {
          email: req.user?.email,
          fullName: null,
          avatarUrl: null,
          createdAt: null,
        }
      });
    }
  });

  // Update user profile
  app.patch('/api/account/profile', requireAuth, async (req: any, res: Response) => {
    try {
      const { user } = req;
      const { fullName } = req.body;

      const { error } = await supabaseAdmin
        .from('profiles')
        .update({ full_name: fullName })
        .eq('id', user.id);

      if (error) throw error;
      res.json({ success: true });
    } catch (error: any) {
      console.error('Update profile error:', error);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  });

  // Get form owner tier (for watermark logic on public form display)
  app.get('/api/forms/:id/tier', async (req: any, res: Response) => {
    try {
      const formId = req.params.id;

      // Get form owner
      const { data: form } = await supabaseAdmin
        .from('forms')
        .select('user_id, is_anonymous')
        .eq('id', formId)
        .single();

      if (!form || form.is_anonymous || !form.user_id) {
        res.json({ isPremium: false, isAnonymous: true });
        return;
      }

      // Check owner's payment status
      const { data: payment } = await supabaseAdmin
        .from('payments')
        .select('is_premium')
        .eq('user_id', form.user_id)
        .single();

      res.json({
        isPremium: payment?.is_premium || false,
        isAnonymous: false,
      });
    } catch (error: any) {
      res.json({ isPremium: false, isAnonymous: true });
    }
  });

  console.log('Supabase routes configured');
}
