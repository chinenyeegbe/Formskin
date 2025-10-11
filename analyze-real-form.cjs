const fs = require('fs');
const cheerio = require('cheerio');

// Read the real form HTML
const html = fs.readFileSync('real-form.html', 'utf8');
const $ = cheerio.load(html);

console.log('=== ANALYZING REAL GOOGLE FORM HTML ===\n');

// Look for form elements
console.log('Form elements:');
$('form').each((i, el) => {
  console.log(`Form ${i + 1}:`);
  console.log(`  Action: ${$(el).attr('action')}`);
  console.log(`  Method: ${$(el).attr('method')}`);
  console.log(`  Class: ${$(el).attr('class')}`);
});

console.log('\n=== INPUT ELEMENTS ===');
$('input').each((i, el) => {
  const $el = $(el);
  console.log(`Input ${i + 1}:`);
  console.log(`  Type: ${$el.attr('type')}`);
  console.log(`  Name: ${$el.attr('name')}`);
  console.log(`  Class: ${$el.attr('class')}`);
  console.log(`  Data attributes: ${Object.keys($el.data()).join(', ')}`);
  console.log('');
});

console.log('\n=== TEXTAREA ELEMENTS ===');
$('textarea').each((i, el) => {
  const $el = $(el);
  console.log(`Textarea ${i + 1}:`);
  console.log(`  Name: ${$el.attr('name')}`);
  console.log(`  Class: ${$el.attr('class')}`);
  console.log(`  Data attributes: ${Object.keys($el.data()).join(', ')}`);
  console.log('');
});

console.log('\n=== SELECT ELEMENTS ===');
$('select').each((i, el) => {
  const $el = $(el);
  console.log(`Select ${i + 1}:`);
  console.log(`  Name: ${$el.attr('name')}`);
  console.log(`  Class: ${$el.attr('class')}`);
  console.log(`  Options: ${$el.find('option').length}`);
  console.log('');
});

console.log('\n=== ELEMENTS WITH "entry" IN NAME ===');
$('[name*="entry"]').each((i, el) => {
  const $el = $(el);
  console.log(`Entry element ${i + 1}:`);
  console.log(`  Tag: ${el.tagName}`);
  console.log(`  Name: ${$el.attr('name')}`);
  console.log(`  Type: ${$el.attr('type')}`);
  console.log(`  Class: ${$el.attr('class')}`);
  console.log(`  Parent classes: ${$el.parent().attr('class')}`);
  console.log('');
});

console.log('\n=== LOOKING FOR QUESTION CONTAINERS ===');
// Look for common Google Forms class patterns
const patterns = [
  '[class*="question"]',
  '[class*="Question"]',
  '[class*="item"]',
  '[class*="Item"]',
  '[class*="field"]',
  '[class*="Field"]',
  '[data-item-id]',
  '[jsname]'
];

patterns.forEach(pattern => {
  const elements = $(pattern);
  if (elements.length > 0) {
    console.log(`Pattern "${pattern}": ${elements.length} elements found`);
    elements.slice(0, 3).each((i, el) => {
      const $el = $(el);
      console.log(`  Element ${i + 1}: ${el.tagName}.${$el.attr('class')}`);
    });
  }
});

console.log('\n=== ELEMENTS WITH DATA ATTRIBUTES ===');
$('[data-item-id], [data-params], [jsname]').slice(0, 10).each((i, el) => {
  const $el = $(el);
  console.log(`Data element ${i + 1}:`);
  console.log(`  Tag: ${el.tagName}`);
  console.log(`  Class: ${$el.attr('class')}`);
  console.log(`  data-item-id: ${$el.attr('data-item-id')}`);
  console.log(`  jsname: ${$el.attr('jsname')}`);
  console.log('');
});
