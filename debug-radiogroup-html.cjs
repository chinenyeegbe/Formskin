const fs = require('fs');
const cheerio = require('cheerio');

// Read the real form HTML
const html = fs.readFileSync('real-form.html', 'utf8');
const $ = cheerio.load(html);

console.log('=== DEBUGGING RADIOGROUP HTML STRUCTURE ===\n');

// Find all radiogroups
const radioGroups = $('[role="radiogroup"]');
console.log(`Found ${radioGroups.length} radiogroups\n`);

radioGroups.each((index, radioGroup) => {
  const $radioGroup = $(radioGroup);
  console.log(`--- Radiogroup ${index + 1} ---`);
  console.log(`Full HTML:\n${$radioGroup.html()}\n`);
  
  // Try different selectors to find radio elements
  const radioSelectors = [
    '[role="radio"]',
    '*[role="radio"]',
    'div[role="radio"]',
    'span[role="radio"]',
    'label[role="radio"]'
  ];
  
  radioSelectors.forEach(selector => {
    const radios = $radioGroup.find(selector);
    console.log(`Selector "${selector}": found ${radios.length} elements`);
    
    if (radios.length > 0) {
      radios.each((i, radio) => {
        const $radio = $(radio);
        console.log(`  Radio ${i + 1}: data-value="${$radio.attr('data-value')}", aria-label="${$radio.attr('aria-label')}", text="${$radio.text().trim()}"`);
      });
    }
  });
  
  console.log('\n' + '='.repeat(50) + '\n');
});