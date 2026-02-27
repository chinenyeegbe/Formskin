import type { Request, Response } from 'express';
import { supabaseAdmin } from './supabase.js';
import { sendSubscriptionConfirmEmail } from './utils/email.js';
import crypto from 'node:crypto';

// Paddle webhook signature verification
function verifyPaddleWebhook(req: Request, publicKey: string): boolean {
  // Get signature from headers
  const signature = req.headers['paddle-signature'] as string;

  if (!signature) {
    console.error('Missing Paddle signature');
    return false;
  }

  // Parse signature header (format: "ts=1234567890;h1=hash")
  const parts = signature.split(';');
  const timestamp = parts.find(p => p.startsWith('ts='))?.split('=')[1];
  const hash = parts.find(p => p.startsWith('h1='))?.split('=')[1];

  if (!timestamp || !hash) {
    console.error('Invalid signature format');
    return false;
  }

  // Verify timestamp is recent (within 5 minutes)
  const now = Math.floor(Date.now() / 1000);
  const ts = parseInt(timestamp);
  if (Math.abs(now - ts) > 300) {
    console.error('Signature timestamp too old');
    return false;
  }

  // Verify signature
  const payload = JSON.stringify(req.body);
  const signedPayload = `${timestamp}:${payload}`;

  try {
    const verify = crypto.createVerify('RSA-SHA256');
    verify.update(signedPayload);
    verify.end();

    return verify.verify(publicKey, hash, 'base64');
  } catch (error) {
    console.error('Signature verification failed:', error);
    return false;
  }
}

export async function handlePaddleWebhook(req: Request, res: Response) {
  try {
    const publicKey = process.env.PADDLE_PUBLIC_KEY || '';

    if (!publicKey) {
      console.warn('PADDLE_PUBLIC_KEY not configured, skipping signature verification');
    } else {
      const isValid = verifyPaddleWebhook(req, publicKey);
      if (!isValid) {
        return res.status(401).json({ error: 'Invalid webhook signature' });
      }
    }

    const event = req.body;
    const eventType = event.event_type;

    console.log(`[Paddle] Received webhook: ${eventType}`);

    // Handle different event types
    switch (eventType) {
      case 'subscription.created':
      case 'subscription.updated':
        await handleSubscriptionUpdate(event.data);
        break;

      case 'subscription.canceled':
        await handleSubscriptionCanceled(event.data);
        break;

      case 'subscription.past_due':
        await handleSubscriptionPastDue(event.data);
        break;

      case 'transaction.completed':
        await handleTransactionCompleted(event.data);
        break;

      default:
        console.log(`[Paddle] Unhandled event type: ${eventType}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('[Paddle] Webhook error:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
}

async function handleSubscriptionUpdate(data: any) {
  try {
    const customerId = data.customer_id;
    const subscriptionId = data.id;
    const status = data.status; // active, past_due, canceled
    const plan = data.items?.[0]?.price?.product?.name || 'starter';
    const userId = data.custom_data?.userId;

    // Get user by Paddle customer ID or email
    const customerEmail = data.customer?.email;

    // Update or create payment record
    const { error } = await supabaseAdmin
      .from('payments')
      .upsert({
        ...(userId ? { user_id: userId } : {}),
        paddle_customer_id: customerId,
        paddle_subscription_id: subscriptionId,
        is_premium: status === 'active',
        plan: plan.toLowerCase().includes('team') ? 'team' : 'starter',
        status: status,
        current_period_end: data.current_billing_period?.ends_at,
      }, {
        onConflict: 'paddle_customer_id',
      });

    if (error) {
      console.error('[Paddle] Error updating subscription:', error);
    } else {
      console.log(`[Paddle] Subscription updated: ${subscriptionId} - ${status}`);
      if (status === 'active' && customerEmail) {
        await sendSubscriptionConfirmEmail(customerEmail, plan === 'team' ? 'Team Plan' : 'Starter Plan');
      }
    }
  } catch (error) {
    console.error('[Paddle] Subscription update failed:', error);
  }
}

async function handleSubscriptionCanceled(data: any) {
  try {
    const subscriptionId = data.id;

    const { error } = await supabaseAdmin
      .from('payments')
      .update({
        is_premium: false,
        status: 'canceled',
      })
      .eq('paddle_subscription_id', subscriptionId);

    if (error) {
      console.error('[Paddle] Error canceling subscription:', error);
    } else {
      console.log(`[Paddle] Subscription canceled: ${subscriptionId}`);
      // TODO: Send cancellation email via Zoho
    }
  } catch (error) {
    console.error('[Paddle] Subscription cancellation failed:', error);
  }
}

async function handleSubscriptionPastDue(data: any) {
  try {
    const subscriptionId = data.id;

    const { error } = await supabaseAdmin
      .from('payments')
      .update({
        status: 'past_due',
      })
      .eq('paddle_subscription_id', subscriptionId);

    if (error) {
      console.error('[Paddle] Error updating past due status:', error);
    } else {
      console.log(`[Paddle] Subscription past due: ${subscriptionId}`);
      // TODO: Send payment failed email via Zoho
    }
  } catch (error) {
    console.error('[Paddle] Past due update failed:', error);
  }
}

async function handleTransactionCompleted(data: any) {
  try {
    const customerId = data.customer_id;

    console.log(`[Paddle] Transaction completed for customer: ${customerId}`);
    // TODO: Send payment success email via Zoho
  } catch (error) {
    console.error('[Paddle] Transaction completion handling failed:', error);
  }
}
