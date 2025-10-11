import fs from 'fs';

const baseUrlArg = process.argv[2];
const portEnv = process.env.PORT;
const defaultPort = portEnv ? Number(portEnv) : 3000;
const baseUrl = baseUrlArg || `http://localhost:${defaultPort}`;

// Read the test form HTML
const html = fs.readFileSync('test-form.html', 'utf8');

// Send to test endpoint
const response = await fetch(`${baseUrl}/api/test-parse`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ html, debug: true })
});

const result = await response.json();
console.log('Debug result:', JSON.stringify(result, null, 2));