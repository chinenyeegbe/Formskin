import { GoogleFormParser } from './server/form-parser.js';

async function main() {
    const url = 'https://docs.google.com/forms/d/e/1FAIpQLSdhET0OtnAhE6aD85y2mwsaV-513MNvVJuZ0KyC6mV1Ly0lmg/viewform';
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const html = await res.text();

    const parser = new GoogleFormParser(html, 'test-id2');
    const parsed = parser.parse();

    const missingOptions = parsed.questions.filter(q =>
        (q.type === 'multiple_choice' || q.type === 'checkboxes') &&
        (!q.options || q.options.length === 0)
    );

    console.log(`Parsed ${parsed.questions.length} total questions.`);
    console.log(`Found ${missingOptions.length} choice questions with missing options.`);
    if (missingOptions.length > 0) {
        console.log(JSON.stringify(missingOptions, null, 2));
    }
}
main();
