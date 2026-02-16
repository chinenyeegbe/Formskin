import { injectMetaTags } from '../server/utils/seo.js';
import { storage } from '../server/storage.js';

async function runTest() {
    console.log('--- HTML Meta Tag Injection Test ---');

    // Seed storage with a test form
    const testId = 'seo-test-form';
    await storage.createForm({
        title: 'SEO Test Form Title',
        description: 'This is a description for the SEO test form.',
        actionUrl: 'https://docs.google.com/forms/d/e/1FAIpQLSf.../formResponse',
        totalQuestions: 5,
        theme: 'indigo',
        sections: [],
        requiresLogin: false,
        originalUrl: 'https://docs.google.com/forms/d/e/1FAIpQLSf.../viewform'
    }, testId);

    console.log(`Created test form with ID: ${testId}`);

    // Base HTML template simulating index.html
    const baseHtml = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Fyll - Turn Google Forms into Forms People Actually Complete</title>
  <meta name="title" content="Fyll - Turn Google Forms into Forms People Actually Complete" />
  <meta name="description" content="Default description" />
  <meta property="og:title" content="Fyll - Default" />
  <meta property="og:description" content="Default og description" />
</head>
<body>
  <div id="root"></div>
</body>
</html>
  `.trim();

    // Test Case 1: Matching Route /f/:id
    console.log('\nTest Case 1: Route /f/:id');
    const enrichedHtml1 = await injectMetaTags(baseHtml, `/f/${testId}`);

    if (enrichedHtml1.includes('<title>SEO Test Form Title - Fyll</title>') &&
        enrichedHtml1.includes('<meta property="og:title" content="SEO Test Form Title" />') &&
        enrichedHtml1.includes('<meta property="og:description" content="This is a description for the SEO test form." />')) {
        console.log('✅ PASS: Meta tags injected correctly.');
    } else {
        console.error('❌ FAIL: Meta tags not injected correctly.');
        console.log('Output:\n', enrichedHtml1);
    }

    // Test Case 2: Non-matching Route /
    console.log('\nTest Case 2: Route / (Home)');
    const enrichedHtml2 = await injectMetaTags(baseHtml, '/');

    if (enrichedHtml2 === baseHtml) {
        console.log('✅ PASS: HTML unchanged for home route.');
    } else {
        console.error('❌ FAIL: HTML changed for home route.');
    }

    // Test Case 3: Invalid ID
    console.log('\nTest Case 3: Invalid ID /f/non-existent');
    const enrichedHtml3 = await injectMetaTags(baseHtml, '/f/non-existent');

    if (enrichedHtml3 === baseHtml) {
        console.log('✅ PASS: HTML unchanged for invalid ID.');
    } else {
        console.error('❌ FAIL: HTML changed for invalid ID.');
    }
}

runTest().catch(console.error);
