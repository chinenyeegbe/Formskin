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

(async () => {
  console.error('Parsing form...');
  const parseRes = await postJSON(`${base}/api/parse`, { url: formUrl });
  writeFileSync('/tmp/parse-result.json', JSON.stringify(parseRes, null, 2));
  const formId = parseRes?.form?.id;
  const questions = parseRes?.questions ?? [];
  if (!formId || !questions.length) {
    console.error('Parse failed or missing formId/questions. See /tmp/parse-result.json');
    console.log(JSON.stringify({ step: 'parse', ok: false, parseRes }));
    process.exit(1);
  }

  const answers = buildOneAnswer(questions);
  if (!answers) {
    console.error('No questions to answer.');
    console.log(JSON.stringify({ step: 'answers', ok: false }));
    process.exit(1);
  }

  console.error('Submitting one answer...');
  const submitRes = await postJSON(`${base}/api/submit`, { formId, answers });
  writeFileSync('/tmp/submit-result.json', JSON.stringify(submitRes, null, 2));

  console.error('Fetching stored responses...');
  const responses = await getJSON(`${base}/api/forms/${formId}/responses`);
  console.log(JSON.stringify({
    step: 'done',
    ok: true,
    formId,
    answered: answers,
    submitStatus: submitRes?.status ?? submitRes?.ok ?? null,
    responsesCount: responses?.count ?? (responses?.responses?.length ?? null),
    firstResponse: responses?.responses?.[0] ?? null
  }));
})();