const fs = require('fs');
const cheerio = require('cheerio');

try {
  const htmlContent = fs.readFileSync('real-form.html', 'utf8');
  const $ = cheerio.load(htmlContent);
  
  console.log('=== Examining listitem structure ===');
  
  const listItems = $('[role="listitem"]');
  console.log(`Found ${listItems.length} listitem elements`);
  
  listItems.each((i, el) => {
    const $item = $(el);
    console.log(`\n--- Listitem ${i + 1} ---`);
    
    // Look for sentinel fields in this listitem
    const sentinels = $item.find('[name*="entry."][name$="_sentinel"]');
    console.log(`Sentinel fields: ${sentinels.length}`);
    
    sentinels.each((j, sentinel) => {
      const name = $(sentinel).attr('name');
      const match = name.match(/entry\.(\d+)_sentinel/);
      if (match) {
        console.log(`  Entry ID: ${match[1]}`);
      }
    });
    
    // Look for question text - usually in spans
    const spans = $item.find('span').filter(function() {
      const text = $(this).text().trim();
      return text.length > 5 && text.length < 200; // Reasonable question length
    });
    
    console.log(`Potential question text spans: ${spans.length}`);
    spans.slice(0, 3).each((j, span) => {
      const text = $(span).text().trim();
      console.log(`  "${text}"`);
    });
    
    // Look for input elements
    const inputs = $item.find('input, textarea, select');
    console.log(`Input elements: ${inputs.length}`);
    
    inputs.each((j, input) => {
      const $input = $(input);
      const type = $input.attr('type') || $input.prop('tagName').toLowerCase();
      const name = $input.attr('name') || 'no-name';
      const value = $input.attr('value') || '';
      console.log(`  Input ${j + 1}: type="${type}" name="${name}" value="${value.substring(0, 30)}${value.length > 30 ? '...' : ''}"`);
    });
    
    // Look for role attributes that might indicate input types
    const roleElements = $item.find('[role]');
    console.log(`Elements with role: ${roleElements.length}`);
    
    roleElements.each((j, roleEl) => {
      const $roleEl = $(roleEl);
      const role = $roleEl.attr('role');
      const tagName = $roleEl.prop('tagName');
      console.log(`  Role: ${role} (${tagName})`);
    });
    
    // Check if this looks like a question container
    const hasEntry = sentinels.length > 0;
    const hasText = spans.length > 0;
    const hasInputs = inputs.length > 0;
    
    console.log(`Is question container: ${hasEntry && (hasText || hasInputs) ? 'YES' : 'NO'}`);
  });
  
} catch (error) {
  console.error('Error:', error.message);
}