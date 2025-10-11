const fs = require('fs');
const cheerio = require('cheerio');

try {
  const htmlContent = fs.readFileSync('real-form.html', 'utf8');
  const $ = cheerio.load(htmlContent);
  
  console.log('=== Checking real-form.html for entry fields ===');
  
  // Check for all input elements with name containing "entry"
  const entryInputs = $('[name*="entry"]');
  console.log(`Found ${entryInputs.length} elements with "entry" in name attribute:`);
  
  entryInputs.each((i, el) => {
    const $el = $(el);
    const name = $el.attr('name');
    const type = $el.attr('type') || $el.prop('tagName').toLowerCase();
    const value = $el.attr('value') || '';
    console.log(`  ${i + 1}. name="${name}" type="${type}" value="${value}"`);
  });
  
  // Check for sentinel fields specifically
  const sentinelFields = $('[name*="entry."][name$="_sentinel"]');
  console.log(`\nFound ${sentinelFields.length} sentinel fields:`);
  
  sentinelFields.each((i, el) => {
    const $el = $(el);
    const name = $el.attr('name');
    console.log(`  ${i + 1}. ${name}`);
  });
  
  // Check for any hidden inputs
  const hiddenInputs = $('input[type="hidden"]');
  console.log(`\nFound ${hiddenInputs.length} hidden inputs:`);
  
  hiddenInputs.each((i, el) => {
    const $el = $(el);
    const name = $el.attr('name') || 'no-name';
    const value = $el.attr('value') || '';
    console.log(`  ${i + 1}. name="${name}" value="${value.substring(0, 50)}${value.length > 50 ? '...' : ''}"`);
  });
  
  // Check for form elements
  const forms = $('form');
  console.log(`\nFound ${forms.length} form elements:`);
  
  forms.each((i, el) => {
    const $el = $(el);
    const action = $el.attr('action') || 'no-action';
    const method = $el.attr('method') || 'no-method';
    console.log(`  ${i + 1}. action="${action}" method="${method}"`);
  });
  
} catch (error) {
  console.error('Error reading real-form.html:', error.message);
}