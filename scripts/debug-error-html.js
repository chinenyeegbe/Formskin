
import fs from 'fs';
const html = fs.readFileSync('error_response.html', 'utf8');

// Find all occurrences of "This is a required question"
const regex = /Do you prefer structured plans/g;
let match;
while ((match = regex.exec(html)) !== null) {
  const index = match.index;
  // Get 500 chars before and after
  const start = Math.max(0, index - 2000);
  const end = Math.min(html.length, index + 500);
  console.log(`--- Match at index ${index} ---`);
  console.log(html.substring(start, end));
  console.log('---------------------------------');
}
