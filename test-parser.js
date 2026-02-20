import fs from 'fs';
import { GoogleFormParser } from './server/form-parser.js';

const html = fs.readFileSync('test-form.html', 'utf8');
const parser = new GoogleFormParser(html, 'test-id');
const parsed = parser.parse();

const allTempQuestions = parsed.questions.filter(q => q.text.includes('Temp'));
console.log('Total Temp Questions found:', allTempQuestions.length);
console.log(JSON.stringify(allTempQuestions, null, 2));

// Log all question lengths to make sure we didn't drop questions
console.log('Total questions parsed:', parsed.questions.length);

const rawJs = parser.jsFormData;
if (rawJs) {
    const jsQuestions = rawJs[1][1];
    console.log('Total JS Questions:', jsQuestions.length);
    const jsTemp = jsQuestions.filter(q => q[1].includes('Temp'));
    console.log('JS Temp Questions:', jsTemp.map(q => ({ id: q[0], title: q[1] })));
}