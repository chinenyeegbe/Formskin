#!/usr/bin/env node
// Simple helper to: parse a Google Form URL -> submit one sample answer -> show stored responses summary
// Usage: node scripts/parse-submit-verify.mjs <BASE_URL> <GOOGLE_FORM_URL>
// Example: node scripts/parse-submit-verify.mjs http://localhost:7080 "https://docs.google.com/forms/d/e/.../viewform"

import process from 'node:process';
import { readFileSync, writeFileSync } from 'node:fs';

const [,, base = 'http://localhost:7080', formUrl] = process.argv;
if (!formUrl) {
  console.error('Missing <GOOGLE_FORM_URL>.');
  process.exit(1);
}

async function postJSON(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const txt = await res.text();
  try { return JSON.parse(txt); } catch { return { raw: txt, status: res.status }; }
}

async function getJSON(url) {
  const res = await fetch(url);
  const txt = await res.text();
  try { return JSON.parse(txt); } catch { return { raw: txt, status: res.status }; }
}

function buildOneAnswer(questions) {
  if (!Array.isArray(questions) || questions.length === 0) return null;
  const q = questions.find(q => q && q.fieldName && (
    q.type === 'short_answer' ||
    q.type === 'paragraph' ||
    q.type === 'multiple_choice' ||
    q.type === 'checkboxes' ||
    q.type === 'dropdown'
  )) || questions[0];

  let ans;
  if (q.type === 'multiple_choice' || q.type === 'dropdown') {
    const opt = (Array.isArray(q.options) && q.options[0]) || { text: 'Option 1', value: 'Option 1' };
    ans = opt.value || opt.text || 'Option 1';
  } else if (q.type === 'checkboxes') {
    const opts = Array.isArray(q.options) ? q.options.slice(0, 2) : [{ text: 'Option 1' }, { text: 'Option 2' }];
    ans = opts.map(o => o.value || o.text || 'Option');
  } else {
    ans = 'Test answer';
  }

  return { [q.fieldName]: ans };
}

function buildRequiredAnswers(questions) {
  const answers = {};
  if (!Array.isArray(questions)) return answers;

  const pickFirstOption = (q) => {
    const opt = (Array.isArray(q.options) && q.options[0]) || { text: 'Option 1', value: 'Option 1' };
    return opt.value || opt.text || 'Option 1';
  };

  for (const q of questions) {
    if (!q || !q.required || !q.fieldName) continue;
    switch (q.type) {
      case 'short_answer':
      case 'paragraph':
        answers[q.fieldName] = 'Test answer';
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
          answers[q.fieldName] = opts.map(o => o.value || o.text || 'Option');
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
            .map(r => {
              const rowVal = r.value || r.text;
              return rowVal ? `${rowVal}:::${firstCol}` : null;
            })
            .filter(Boolean);
        } else {
          answers[q.fieldName] = pickFirstOption(q);
        }
        break;
      }
      default:
        // Fallback
        answers[q.fieldName] = pickFirstOption(q);
        break;
    }
  }

  // If no required questions, answer at least one to exercise submit path
  if (Object.keys(answers).length === 0) {
    const one = buildOneAnswer(questions);
    return one || answers;
  }

  return answers;
}

// Fallback: build answers for all questions when required flags are unreliable
function buildAnswersForAllQuestions(questions) {
  const answers = {};
  if (!Array.isArray(questions)) return answers;

  const pickFirstOption = (q) => {
    const opt = (Array.isArray(q.options) && q.options[0]) || { text: 'Option 1', value: 'Option 1' };
    return opt.value || opt.text || 'Option 1';
  };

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
          answers[q.fieldName] = opts.map(o => o.value || o.text || 'Option');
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
            .map(r => {
              const rowVal = r.value || r.text;
              return rowVal ? `${rowVal}:::${firstCol}` : null;
            })
            .filter(Boolean);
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
}

(async () => {
  console.error('Parsing form...');
  const parseRes = await postJSON(`${base}/api/parse`, { url: formUrl });
  writeFileSync('/tmp/parse-result.json', JSON.stringify(parseRes, null, 2));
  // Support multiple response shapes: { success, data }, or legacy { form, questions }
  const parseData = parseRes?.data || parseRes?.form || parseRes;
  const formId = parseData?.id;
  const questions = parseData?.questions ?? [];
  if (!formId || !questions.length) {
    console.error('Parse failed or missing formId/questions. See /tmp/parse-result.json');
    console.log(JSON.stringify({ step: 'parse', ok: false, parseRes }));
    process.exit(1);
  }

  // Always answer all questions to avoid Google 400 due to missing required fields
  const answers = buildAnswersForAllQuestions(questions);
  if (!answers || Object.keys(answers).length === 0) {
    console.error('No questions to answer.');
    console.log(JSON.stringify({ step: 'answers', ok: false }));
    process.exit(1);
  }

  console.error('Submitting answers for all questions...');
  const submitRes = await postJSON(`${base}/api/submit`, { formId, answers });
  writeFileSync('/tmp/submit-result.json', JSON.stringify(submitRes, null, 2));

  console.error('Fetching stored responses...');
  const responses = await getJSON(`${base}/api/forms/${formId}/responses`);
  const responsesData = responses?.data || responses;
  const responsesCount = Array.isArray(responsesData)
    ? responsesData.length
    : (responsesData?.count ?? (responsesData?.responses?.length ?? null));
  const firstResponse = Array.isArray(responsesData)
    ? responsesData[0]
    : (responsesData?.responses?.[0] ?? null);
  console.log(JSON.stringify({
    step: 'done',
    ok: true,
    formId,
    answered: answers,
    submitStatus: submitRes?.success ?? submitRes?.status ?? submitRes?.ok ?? null,
    responsesCount,
    firstResponse
  }));
})();
