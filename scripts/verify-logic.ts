
import { storage } from '../server/storage';
import { type InsertForm, type InsertResponse, type InsertAnalyticsEvent } from '../shared/schema';

async function verifyLogic() {
  console.log('Starting logic verification...');

  // 1. Create a Form
  console.log('Creating test form...');
  const formInput: InsertForm = {
    title: 'Test Form E2E',
    description: 'Verifying analytics',
    actionUrl: 'https://docs.google.com/forms/d/e/123/formResponse',
    totalQuestions: 2,
    theme: 'indigo',
    sections: [],
    requiresLogin: false,
    introPage: null,
    originalUrl: 'https://docs.google.com/forms/d/123/viewform'
  };
  
  const form = await storage.createForm(formInput);
  console.log('Form created:', form.id);

  // 2. Simulate Form Submission (Response)
  console.log('Simulating submission...');
  const responseInput: InsertResponse = {
    formId: form.id,
    questionId: 'form_response',
    value: JSON.stringify({ "entry.123": "Answer" })
  };
  await storage.createResponse(responseInput);
  console.log('Response created');

  // 3. Simulate Analytics Event (Submit)
  console.log('Simulating analytics submit event...');
  const sessionId = `session_${Date.now()}`;
  const eventInput: InsertAnalyticsEvent = {
    formId: form.id,
    eventType: 'submit',
    sessionId: sessionId,
    stepIndex: 1,
    questionId: 'submit_btn',
    metadata: {}
  };
  await storage.createAnalyticsEvent(eventInput);
  console.log('Analytics event created');

  // 4. Verify Analytics Fetch
  console.log('Fetching analytics...');
  const events = await storage.getAnalyticsEvents(form.id);
  console.log('Events found:', events.length);
  
  const submitEvent = events.find(e => e.eventType === 'submit');
  if (submitEvent) {
    console.log('SUCCESS: Submit event found in analytics');
  } else {
    console.error('FAILURE: Submit event NOT found in analytics');
  }

  // 5. Verify Dashboard Summary Logic (simulated)
  // Replicating logic from server/supabaseRoutes.ts
  const totalSessions = new Set(events.map(e => e.sessionId)).size;
  const totalSubmissions = events.filter(e => e.eventType === 'submit').length;
  // Note: Dashboard uses 'responses' table count for totalSubmissions, 
  // but FormAnalytics uses 'submit' event count.
  // Let's check responses table count too.
  const responses = await storage.getResponsesByFormId(form.id);
  console.log('Responses in DB:', responses.length);

  if (responses.length > 0) {
      console.log('SUCCESS: Response record found');
  } else {
      console.error('FAILURE: Response record NOT found');
  }

  console.log('Verification complete.');
}

verifyLogic().catch(console.error);
