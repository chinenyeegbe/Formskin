
import { GoogleFormParser } from '../server/form-parser';
import fs from 'fs';

const FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSddbT833Q8t7C5yK_8gW6-0J0y8g5H10y5g9/viewform';

async function inspect() {
  console.log('Argv:', process.argv);
  let html: string;
  if (process.argv[2]) {
    if (fs.existsSync(process.argv[2])) {
      console.log(`Reading from file: ${process.argv[2]}`);
      html = fs.readFileSync(process.argv[2], 'utf-8');
    } else {
      console.log(`File not found: ${process.argv[2]}, fetching default URL...`);
      const res = await fetch(FORM_URL);
      html = await res.text();
    }
  } else {
    console.log('Fetching form...');
    const res = await fetch(FORM_URL);
    html = await res.text();
  }
  
  console.log('Parsing form...');
  const parser = new GoogleFormParser(html, 'test-form');
  const form = parser.parse();

  console.log('--- Form Structure ---');
  console.log(`Action URL: ${form.actionUrl}`);
  
  // Check for ifkv in hidden tokens
  console.log('Hidden Tokens:', Object.keys(form.hiddenTokens));
  if (form.hiddenTokens['ifkv']) {
    console.log(`ifkv found: ${form.hiddenTokens['ifkv']}`);
  } else {
    console.log('ifkv NOT found in hidden tokens');
  }

  // Check action URL for ifkv
  try {
    const url = new URL(form.actionUrl);
    const ifkv = url.searchParams.get('ifkv');
    console.log(`Action URL ifkv: ${ifkv}`);
  } catch (e) {
    console.log('Invalid Action URL');
  }

  console.log('\n--- Sections ---');
  form.sections?.forEach(s => {
    console.log(`Section [${s.id}] (GoogleID: ${s.googleId}): ${s.title}`);
  });

  console.log('\n--- Questions ---');
  form.questions.forEach((q, index) => {
    console.log(`[${index}] ${(q.text || '').substring(0, 50)}...`);
    console.log(`  Field: ${q.fieldName}`);
    console.log(`  Required: ${q.required}`);
    console.log(`  Section: ${q.sectionId}`);
    console.log(`  Type: ${q.type}`);
  });
}

inspect().catch(console.error);
