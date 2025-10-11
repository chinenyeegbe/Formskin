const fs = require('fs');
const cheerio = require('cheerio');

// Read the real form HTML
const html = fs.readFileSync('real-form.html', 'utf8');
const $ = cheerio.load(html);

console.log('=== DEBUGGING CHEERIO .each() BEHAVIOR ===\n');

// Find the first radiogroup
const radioGroup = $('[role="radiogroup"]').first();
console.log(`Found radiogroup: ${radioGroup.length > 0 ? 'YES' : 'NO'}`);

if (radioGroup.length > 0) {
  // Find radio elements within the radiogroup
  const radioElements = radioGroup.find('[role="radio"]');
  console.log(`Found ${radioElements.length} radio elements using find()`);
  
  // Test different ways to iterate
  console.log('\n--- Method 1: Using .each() ---');
  radioElements.each((index, element) => {
    const $radio = $(element);
    console.log(`Radio ${index + 1}: data-value="${$radio.attr('data-value')}", aria-label="${$radio.attr('aria-label')}"`);
  });
  
  console.log('\n--- Method 2: Using .get() and forEach ---');
  radioElements.get().forEach((element, index) => {
    const $radio = $(element);
    console.log(`Radio ${index + 1}: data-value="${$radio.attr('data-value')}", aria-label="${$radio.attr('aria-label')}"`);
  });
  
  console.log('\n--- Method 3: Using for loop ---');
  for (let i = 0; i < radioElements.length; i++) {
    const element = radioElements.get(i);
    const $radio = $(element);
    console.log(`Radio ${i + 1}: data-value="${$radio.attr('data-value')}", aria-label="${$radio.attr('aria-label')}"`);
  }
  
  console.log('\n--- Method 4: Direct attribute access ---');
  for (let i = 0; i < radioElements.length; i++) {
    const $radio = radioElements.eq(i);
    console.log(`Radio ${i + 1}: data-value="${$radio.attr('data-value')}", aria-label="${$radio.attr('aria-label')}"`);
  }
}