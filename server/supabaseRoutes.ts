import type { Express, Request, Response } from "express";
import { requireAuth, optionalAuth } from "./auth";
import { nanoid } from "nanoid";
import { z } from "zod";
import { db } from "./db";
import { formsTable, paymentsTable, eq, and, desc, sql as drizzleSql } from "@shared/schema";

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
      
      const forms = await db.query.formsTable.findMany({
        where: eq(formsTable.userId, userId),
        orderBy: desc(formsTable.createdAt),
      });
      
      res.json(forms || []);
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
      const payment = await db.query.paymentsTable.findFirst({
        where: eq(paymentsTable.userId, userId),
      });
      
      const isPremium = payment?.isPremium || false;
      const limit = isPremium ? 999999 : 3; // Unlimited for premium, 3 for free
      
      // Count non-archived forms
      const result = await db.select({ count: drizzleSql<number>`cast(count(*) as integer)` })
        .from(formsTable)
        .where(and(
          eq(formsTable.userId, userId),
          eq(formsTable.isArchived, false)
        ));
      
      const formCount = result[0]?.count || 0;
      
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

  // Create or update form in database
  app.post('/api/forms/save', optionalAuth, async (req: any, res: Response) => {
    try {
      const body = createFormSchema.parse(req.body);
      const userId = req.user?.id;
      const isAnonymous = !userId;
      
      // If authenticated, check form limit
      if (userId) {
        const payment = await db.query.paymentsTable.findFirst({
          where: eq(paymentsTable.userId, userId),
        });
        
        const isPremium = payment?.isPremium || false;
        
        if (!isPremium) {
          const result = await db.select({ count: drizzleSql<number>`cast(count(*) as integer)` })
            .from(formsTable)
            .where(and(
              eq(formsTable.userId, userId),
              eq(formsTable.isArchived, false)
            ));
          
          const count = result[0]?.count || 0;
          if (count >= 3) {
            return res.status(403).json({ 
              error: 'FREE_LIMIT_REACHED',
              message: 'You have reached the free tier limit of 3 forms. Please upgrade to create more.' 
            });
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
        userId: userId || null,
        originalUrl: body.originalUrl,
        beautifiedUrl,
        title: body.title || 'Untitled Form',
        description: body.description,
        actionUrl: body.actionUrl,
        totalQuestions: body.totalQuestions || 0,
        theme: body.theme || 'indigo',
        sections: body.sections,
        introPage: body.introPage,
        isAnonymous,
        isArchived: false,
      };
      
      const result = await db.insert(formsTable)
        .values(formData)
        .returning();
      
      const form = result[0];
      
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
      
      const result = await db.update(formsTable)
        .set({ isArchived: true, updatedAt: new Date() })
        .where(and(
          eq(formsTable.id, id),
          eq(formsTable.userId, userId)
        ))
        .returning();
      
      const data = result[0];
      
      if (!data) {
        return res.status(404).json({ error: 'Form not found or unauthorized' });
      }
      
      res.json(data);
    } catch (error: any) {
      console.error('Archive form error:', error);
      res.status(500).json({ error: 'Failed to archive form' });
    }
  });

  // Get form by ID (authenticated or public)
  app.get('/api/forms/by-id/:id', optionalAuth, async (req: any, res: Response) => {
    try {
      const { id } = req.params;
      
      const form = await db.query.formsTable.findFirst({
        where: eq(formsTable.id, id),
      });
      
      if (!form) {
        return res.status(404).json({ error: 'Form not found' });
      }
      
      // Check if archived
      if (form.isArchived) {
        return res.status(410).json({ error: 'FORM_ARCHIVED', message: 'This form has been archived' });
      }
      
      // Check if anonymous form expired
      if (form.isAnonymous) {
        const createdAt = new Date(form.createdAt);
        const expiryTime = new Date(createdAt.getTime() + 24 * 60 * 60 * 1000);
        
        if (new Date() > expiryTime) {
          // Auto-archive expired anonymous form
          await db.update(formsTable)
            .set({ isArchived: true })
            .where(eq(formsTable.id, id));
          
          return res.status(410).json({ error: 'FORM_EXPIRED', message: 'This anonymous form has expired' });
        }
      }
      
      // Check authorization for private forms
      if (form.userId && (!req.user || form.userId !== req.user.id)) {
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
      const existing = await db.query.paymentsTable.findFirst({
        where: eq(paymentsTable.userId, userId),
      });
      
      if (existing) {
        return res.json(existing);
      }
      
      // Create new payment record
      const result = await db.insert(paymentsTable)
        .values({
          userId,
          isPremium: false,
          plan: 'free',
          status: 'active',
        })
        .returning();
      
      const payment = result[0];
      res.json(payment);
    } catch (error: any) {
      console.error('Initialize payment error:', error);
      res.status(500).json({ error: 'Failed to initialize payment' });
    }
  });

  console.log('Supabase routes configured');
}
