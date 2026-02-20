import { db } from './server/db.js';
import { questions, forms } from '@shared/schema.js';
import { eq } from 'drizzle-orm';

async function main() {
    const url = 'https://docs.google.com/forms/d/e/1FAIpQLSdvjHDjbO4KdMV20I-_9PmGEByAPyBhD7SERnXFoCVxh7oJYg/viewform';

    // 0. Clean DB
    console.log('Cleaning old form tests from DB...');
    const formId = '1FAIpQLSdvjHDjbO4KdMV20I-_9PmGEByAPyBhD7SERnXFoCVxh7oJYg';
    await db.delete(questions).where(eq(questions.formId, formId)).execute();
    await db.delete(forms).where(eq(forms.id, formId)).execute();
    await db.delete(forms).where(eq(forms.external_form_id, formId)).execute();

    // 1. Parse
    console.log('Parsing...');
    const parseRes = await fetch('http://localhost:5001/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, clearCache: true })
    });
    const parsed = await parseRes.json();
    if (!parsed.success) {
        console.error('Parse failed:', parsed);
        return;
    }
    const numQuestions = parsed.data.questions.length;
    console.log(`Parsed successfully. ID: ${parsed.data.form.id}, Questions: ${numQuestions}`);

    // 2. Publish
    console.log('Publishing...');
    const pubRes = await fetch('http://localhost:5001/api/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            form: parsed.data.form,
            questions: parsed.data.questions
        })
    });
    const published = await pubRes.json();
    if (!published.success) {
        console.error('Publish failed:', published);
        return;
    }
    console.log(`Published successfully. Share link: ${published.shareLink}`);

    // 3. Verify in DB
    console.log('Fetching from DB...');
    const getRes = await fetch(`http://localhost:5001/api/forms/${formId}`);
    const getJson = await getRes.json();
    if (!getJson.success) {
        console.error('Fetch failed:', getJson);
        return;
    }
    console.log(`Fetched successfully. DB Questions: ${getJson.data.questions.length}`);
    console.log('End to end publish flow works!');

    process.exit(0);
}

main();
