const fs = require('fs');
const cheerio = require('cheerio');

// Read the real form HTML
const html = fs.readFileSync('real-form.html', 'utf8');
const $ = cheerio.load(html);

console.log('=== EXAMINING RADIOGROUP STRUCTURE ===');

// Find all radiogroup elements
const radioGroups = $('[role="radiogroup"]');
console.log(`Found ${radioGroups.length} radiogroup elements`);

radioGroups.each((index, element) => {
  const $radioGroup = $(element);
  
  console.log(`\n--- Radiogroup ${index + 1} ---`);
  console.log(`HTML snippet (first 200 chars): ${$radioGroup.html().substring(0, 200)}...`);
  
  // Find all children with role="radio"
  const radioElements = $radioGroup.find('[role="radio"]');
  console.log(`Direct find('[role="radio"]'): ${radioElements.length} elements`);
  
  // Try different selectors
  const radioElementsAll = $radioGroup.find('*[role="radio"]');
  console.log(`find('*[role="radio"]'): ${radioElementsAll.length} elements`);
  
  const radioElementsChildren = $radioGroup.children('[role="radio"]');
  console.log(`children('[role="radio"]'): ${radioElementsChildren.length} elements`);
  
  // Look for all elements with role attribute
  const allRoleElements = $radioGroup.find('[role]');
  console.log(`All elements with role attribute: ${allRoleElements.length}`);
  
  allRoleElements.each((i, roleEl) => {
    const role = $(roleEl).attr('role');
    console.log(`  Element ${i + 1}: role="${role}"`);
  });
  
  // Look for all elements with data-value
  const dataValueElements = $radioGroup.find('[data-value]');
  console.log(`Elements with data-value: ${dataValueElements.length}`);
  
  dataValueElements.each((i, dataEl) => {
    const $dataEl = $(dataEl);
    const dataValue = $dataEl.attr('data-value');
    const role = $dataEl.attr('role');
    const ariaLabel = $dataEl.attr('aria-label');
    
    console.log(`  Data element ${i + 1}:`);
    console.log(`    data-value: "${dataValue}"`);
    console.log(`    role: "${role}"`);
    console.log(`    aria-label: "${ariaLabel}"`);
  });
});

console.log('\n=== SUMMARY ===');
console.log('This script examines the exact structure of radiogroup elements.');