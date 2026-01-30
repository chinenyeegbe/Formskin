
import { createClient } from '@supabase/supabase-js';
// import 'dotenv/config';

// Re-create supabase admin client here to verify directly
const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error("Missing Supabase credentials in .env");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

const FORM_URL = "https://docs.google.com/forms/d/e/1FAIpQLSdhET0OtnAhE6aD85y2mwsaV-513MNvVJuZ0KyC6mV1Ly0lmg/viewform";
const API_BASE = "http://localhost:5001";

async function main() {
  console.log("1. Parsing form...");
  const parseRes = await fetch(`${API_BASE}/api/parse`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: FORM_URL, clearCache: true })
  });

  // Debug: Fetch raw HTML to check tokens
  console.log("Fetching raw HTML to check tokens...");
  const htmlRes = await fetch(FORM_URL);
  const html = await htmlRes.text();
  const ifkvMatch = html.match(/[?&]ifkv=([^&"'\s]+)/) || html.match(/"ifkv"\s*:\s*"([^"]+)"/) || html.match(/action="[^"]*ifkv=([^&"'\s]+)[^"]*"/);
  console.log("IFKV found in HTML:", ifkvMatch ? ifkvMatch[1] : "Not found");
  const atMatch = html.match(/name="at"\s+value="([^"]+)"/) || html.match(/"at"\s*:\s*"([^"]+)"/);
  console.log("AT found in HTML:", atMatch ? atMatch[1] : "Not found");
  const actionMatches = Array.from(html.matchAll(/<form[^>]+action="([^"]+)"/g)).map(match => match[1]);
  console.log("Form actions found:", actionMatches);
  const hiddenInputs = Array.from(html.matchAll(/<input[^>]+type="hidden"[^>]*>/g)).map(match => match[0]);
  const hiddenNames = hiddenInputs.map(input => {
    const nameMatch = input.match(/name="([^"]+)"/);
    return nameMatch ? nameMatch[1] : null;
  }).filter(Boolean);
  console.log("Hidden input names:", hiddenNames);
  const gridRefs = Array.from(html.matchAll(/entry\.532720498[^"'\\s>]*/g)).map(match => match[0]);
  console.log("Grid entry refs:", gridRefs.slice(0, 20));

  if (!parseRes.ok) {
    console.error("Parse failed:", await parseRes.text());
    return;
  }

  const parseData = await parseRes.json();
  if (!parseData.success) {
    console.error("Parse returned error:", parseData);
    return;
  }

  const form = parseData.data;
  console.log(`Parsed form "${form.title}" with ID: ${form.id}`);
  console.log(`Action URL: ${form.actionUrl}`);
  console.log(`Hidden Tokens: ${JSON.stringify(form.hiddenTokens)}`);
  // console.log("Questions:", JSON.stringify(form.questions, null, 2));
  form.questions.forEach((q: any) => {
    console.log(`Q: "${q.text}" | ID: ${q.fieldName} | Type: ${q.type} | Required: ${q.required}`);
    if (q.options) {
      console.log(`   Options: ${JSON.stringify(q.options.map((o: any) => o.text))}`);
    }
  });
  
  const pickFirstOption = (q: any) => {
    const opt = (Array.isArray(q.options) && q.options[0]) || { text: 'Option 1', value: 'Option 1' };
    return opt.value || opt.text || 'Option 1';
  };

  const buildAnswersForAllQuestions = (questions: any[]) => {
    const answers: Record<string, string | string[]> = {};
    for (const q of questions) {
      if (!q || !q.fieldName) continue;
      switch (q.type) {
        case 'short_answer': {
          const text = (q.text || '').toLowerCase();
          if (text.includes('email')) {
            answers[q.fieldName] = 'test@example.com';
          } else if (text.includes('phone')) {
            answers[q.fieldName] = '+1 555-123-4567';
          } else if (text.includes('name')) {
            answers[q.fieldName] = 'Test User';
          } else {
            answers[q.fieldName] = 'Test answer';
          }
          break;
        }
        case 'paragraph':
          answers[q.fieldName] = 'This is a longer test answer for verification.';
          break;
        case 'multiple_choice':
        case 'dropdown':
        case 'linear_scale':
        case 'rating':
          answers[q.fieldName] = pickFirstOption(q);
          break;
        case 'checkboxes':
          if (Array.isArray(q.options) && q.options.length > 0) {
            const opts = q.options.slice(0, Math.min(2, q.options.length));
            answers[q.fieldName] = opts.map((o: any) => o.value || o.text || 'Option');
          } else {
            answers[q.fieldName] = ['Option 1'];
          }
          break;
        case 'date':
          answers[q.fieldName] = '2025-10-11';
          break;
        case 'time':
          answers[q.fieldName] = '14:30';
          break;
        case 'datetime':
          answers[q.fieldName] = '2025-10-11T14:30';
          break;
        case 'multiple_choice_grid':
        case 'checkbox_grid': {
          const rows = Array.isArray(q.options) ? q.options : [];
          const cols = Array.isArray(q.gridColumns) ? q.gridColumns : [];
          const firstCol = cols[0]?.value || cols[0]?.text;
          if (rows.length > 0 && firstCol) {
            answers[q.fieldName] = rows
              .map((r: any) => {
                const rowVal = r.value || r.text;
                return rowVal ? `${rowVal}:::${firstCol}` : null;
              })
              .filter(Boolean) as string[];
          } else {
            answers[q.fieldName] = pickFirstOption(q);
          }
          break;
        }
        default:
          answers[q.fieldName] = pickFirstOption(q);
          break;
      }
    }
    return answers;
  };

  console.log("2. Submitting form...");

  const answers = buildAnswersForAllQuestions(form.questions || []);

  const skippedSectionIds: string[] = [];
  if (answers["entry.1139434798"] === "No" && form.sections) {
      const teamSection = form.sections.find((s: any) => s.title && s.title.includes("Team"));
      if (teamSection) {
          console.log(`Skipping section: ${teamSection.title} (${teamSection.id})`);
          skippedSectionIds.push(teamSection.id);
      }
  }

  const submitRes = await fetch(`${API_BASE}/api/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      formUrl: FORM_URL,
      formId: form.id,
      answers,
      skippedSectionIds
    })
  });

  if (!submitRes.ok) {
    console.error("Submit failed:", await submitRes.text());
    return;
  }

  const submitData = await submitRes.json();
  if (!submitData.success) {
    console.error("Submit returned error:", submitData);
    return;
  }

  console.log("Submission successful to Google Forms.");

  console.log("3. Verifying Supabase insertion...");
  // Wait a moment for async insert (though code awaits it, safe to wait)
  await new Promise(r => setTimeout(r, 2000));

  // Query responses table
  const { data: responses, error } = await supabase
    .from('responses')
    .select('*')
    .eq('form_id', form.id)
    .order('submitted_at', { ascending: false })
    .limit(1);

  if (error) {
    console.error("Supabase query failed:", error);
    return;
  }

  if (responses && responses.length > 0) {
    const latest = responses[0];
    console.log("Found response in Supabase:", latest);
    
    // Check if question_id is present (if applicable)
    if ('question_id' in latest) {
       console.log("question_id column exists. Value:", latest.question_id);
    } else {
       console.log("question_id column NOT found in returned data (might not be selected or column missing)");
    }
    
    // Verify value matches
    console.log("Response value:", latest.value);
  } else {
    console.error("No response found in Supabase for this form!");
  }
}

main().catch(console.error);
