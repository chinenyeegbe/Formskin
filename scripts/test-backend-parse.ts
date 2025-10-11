import fs from 'fs';
import path from 'path';
import express from 'express';
import router from '../server/routes.ts';

async function main() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(router);

  const htmlPath = path.resolve(process.cwd(), 'test-form.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  // Use supertest dynamically without adding dependency to package.json
  const { default: request } = await import('supertest');

  const res = await request(app)
    .post('/api/test-parse')
    .set('Content-Type', 'application/json')
    .send({ html, debug: true });

  if (res.status !== 200) {
    console.error('Request failed:', res.status, res.body);
    process.exit(1);
  }

  const data = res.body;
  console.log('Backend parse result summary:');
  const form = data.form || data.data || data;
  console.log('Title:', form.title);
  console.log('Questions:', form.questions?.length);

  const linear = (form.questions || []).filter((q: any) => q.type === 'linear_scale' || q.type === 'rating');
  for (const q of linear) {
    console.log(`Linear/Rating: ${q.text}`);
    const scaleLabelsOption = q.options?.find((o: any) => o.value === 'scale_labels');
    const [startLabel, endLabel] = scaleLabelsOption?.text?.split(' ... ') || ['', ''];
    console.log(' - startLabel:', startLabel);
    console.log(' - endLabel:', endLabel);
    console.log(' - option values:', (q.options || []).map((o: any) => o.value).join(','));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});