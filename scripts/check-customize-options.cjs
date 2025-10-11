const fetch = require('node-fetch');

async function main() {
  const formId = process.argv[2];
  if (!formId) {
    console.error('Usage: node scripts/check-customize-options.cjs <formId>');
    process.exit(1);
  }

  const res = await fetch(`http://localhost:5000/api/forms/${formId}`);
  if (!res.ok) {
    console.error('Failed to fetch form', res.status);
    process.exit(1);
  }
  const data = await res.json();
  const questions = data?.data?.questions || [];
  const q2 = questions[1];
  console.log('Question 2:', q2?.text);
  console.log('Type:', q2?.type);
  console.log('Options:', (q2?.options || []).map(o => o.text));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});