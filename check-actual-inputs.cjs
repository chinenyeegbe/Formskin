const fs = require('fs');
const cheerio = require('cheerio');

try {
  const htmlContent = fs.readFileSync('real-form.html', 'utf8');
  const $ = cheerio.load(htmlContent);
  
  console.log('=== Checking for actual input fields in real-form.html ===');
  
  // Get the entry IDs from sentinel fields
  const sentinelFields = $('[name*="entry."][name$="_sentinel"]');
  const entryIds = [];
  
  sentinelFields.each((i, el) => {
    const name = $(el).attr('name');
    const match = name.match(/entry\.(\d+)_sentinel/);
    if (match) {
      entryIds.push(match[1]);
    }
  });
  
  console.log(`Found entry IDs: ${entryIds.join(', ')}`);
  
  // Look for actual input fields for each entry ID
  entryIds.forEach(entryId => {
    console.log(`\n--- Checking for entry.${entryId} ---`);
    
    // Look for the actual input field (not sentinel)
    const actualInputs = $(`[name="entry.${entryId}"]`).not('[name$="_sentinel"]');
    console.log(`Found ${actualInputs.length} actual input fields for entry.${entryId}`);
    
    actualInputs.each((i, el) => {
      const $el = $(el);
      const type = $el.attr('type') || $el.prop('tagName').toLowerCase();
      const value = $el.attr('value') || '';
      console.log(`  Input ${i + 1}: type="${type}" value="${value}"`);
    });
    
    // Look for any elements with data-item-id matching the entry ID
    const dataItemElements = $(`[data-item-id="${entryId}"]`);
    console.log(`Found ${dataItemElements.length} elements with data-item-id="${entryId}"`);
    
    // Look for any elements with jsname attribute near this entry
    const sentinelElement = $(`[name="entry.${entryId}_sentinel"]`);
    if (sentinelElement.length > 0) {
      const container = sentinelElement.closest('[data-item-id], [jsname], div');
      console.log(`Container found: ${container.length > 0 ? 'yes' : 'no'}`);
      
      if (container.length > 0) {
        const jsname = container.attr('jsname');
        const dataItemId = container.attr('data-item-id');
        console.log(`  Container jsname: ${jsname || 'none'}`);
        console.log(`  Container data-item-id: ${dataItemId || 'none'}`);
        
        // Look for text in this container
        const text = container.text().trim();
        console.log(`  Container text (first 100 chars): ${text.substring(0, 100)}${text.length > 100 ? '...' : ''}`);
      }
    }
  });
  
} catch (error) {
  console.error('Error:', error.message);
}