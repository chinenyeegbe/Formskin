
// @ts-nocheck
import { test, describe, it, before, after, mock } from 'node:test';
import assert from 'node:assert';
import request from 'supertest';
import { serve } from '@hono/node-server';

// Mock env vars before importing app
process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';
process.env.VITE_SUPABASE_ANON_KEY = 'public-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';

// Mock fetch globally to prevent actual network requests
const originalFetch = global.fetch;
global.fetch = mock.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
  const urlStr = url.toString();
  
  // Mock Supabase auth user request
  if (urlStr.includes('/auth/v1/user')) {
    return new Response(JSON.stringify({
      id: 'test-user-id',
      email: 'test@example.com'
    }), { status: 200 });
  }

  // Mock Waitlist insert
  if (urlStr.includes('/rest/v1/waitlist_signups')) {
    return new Response(JSON.stringify({ success: true }), { status: 201 });
  }

  return new Response(JSON.stringify({}), { status: 200 });
});

// Import app after mocking env
import { app } from '../index';

// Create a server instance for supertest with random port
const server = serve({
  fetch: app.fetch,
  port: 0
});

describe('Authentication Routes', () => {
  after(() => {
    global.fetch = originalFetch;
  });

  it('should return 401 for protected route /api/forms/my-forms without token', async () => {
    await request(server)
      .get('/api/forms/my-forms')
      .expect(401);
  });

  it('should return 401 for protected route /api/forms/claim without token', async () => {
    await request(server)
      .post('/api/forms/claim')
      .send({ formId: '00000000-0000-0000-0000-000000000000' }) // Dummy UUID
      .expect(401);
  });

  it('should return 401 for protected route /api/auth/session without token', async () => {
    await request(server)
      .get('/api/auth/session')
      .expect(401);
  });
  
  // Verify that waitlist endpoint is public
  it('should allow public access to /api/waitlist', async () => {
    await request(server)
      .post('/api/waitlist')
      .send({ email: 'test@example.com', plan: 'free' })
      .expect((res) => {
        // Should be 200 or 400 (if validation fails) or 500 (if DB fails), but NOT 401
        assert.notEqual(res.status, 401);
      });
  });
});
