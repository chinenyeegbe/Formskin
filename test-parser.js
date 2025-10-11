import fs from 'fs';

// Read the test form HTML
const html = fs.readFileSync('./test-form.html', 'utf8');

// Send to test endpoint
const testData = {
  html: html
};

fetch('http://localhost:3000/api/test-parse', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(testData)
})
.then(response => response.json())
.then(data => {
  console.log('Test result:', JSON.stringify(data, null, 2));
})
.catch(error => {
  console.error('Error:', error);
});