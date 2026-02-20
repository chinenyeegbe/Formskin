import { GoogleFormParser } from './server/form-parser.js';

async function main() {
    const url = 'https://docs.google.com/forms/d/e/1FAIpQLSdhET0OtnAhE6aD85y2mwsaV-513MNvVJuZ0KyC6mV1Ly0lmg/viewform';
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const html = await res.text();

    const parser = new GoogleFormParser(html, 'test-id-sections');
    const parsed = parser.parse();

    console.log(`Parsed ${parsed.questions.length} total questions.`);
    console.log(`Parsed sections:`, JSON.stringify(parsed.sections, null, 2));
}

main();
