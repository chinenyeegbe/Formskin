const fs = require('fs');
const cheerio = require('cheerio');

try {
  const htmlContent = fs.readFileSync('real-form.html', 'utf8');
  const $ = cheerio.load(htmlContent);
  
  console.log('=== Examining form structure around sentinel fields ===');
  
  // Get the entry IDs from sentinel fields
  const sentinelFields = $('[name*="entry."][name$="_sentinel"]');
  
  sentinelFields.each((i, el) => {
    const $sentinel = $(el);
    const name = $sentinel.attr('name');
    const match = name.match(/entry\.(\d+)_sentinel/);
    
    if (match) {
      const entryId = match[1];
      console.log(`\n--- Entry ${entryId} ---`);
      
      // Find the parent container
      let $container = $sentinel.parent();
      let level = 1;
      
      // Go up the DOM tree to find meaningful containers
      while ($container.length > 0 && level <= 5) {
        const tagName = $container.prop('tagName');
        const className = $container.attr('class') || '';
        const jsname = $container.attr('jsname') || '';
        const dataItemId = $container.attr('data-item-id') || '';
        const role = $container.attr('role') || '';
        
        console.log(`  Level ${level} (${tagName}): class="${className}" jsname="${jsname}" data-item-id="${dataItemId}" role="${role}"`);
        
        // Look for text content in this container
        const directText = $container.contents().filter(function() {
          return this.nodeType === 3; // Text nodes
        }).text().trim();
        
        if (directText) {
          console.log(`    Direct text: "${directText}"`);
        }
        
        // Look for spans with text
        const spans = $container.find('span').filter(function() {
          return $(this).text().trim().length > 0;
        });
        
        if (spans.length > 0) {
          console.log(`    Found ${spans.length} spans with text:`);
          spans.slice(0, 3).each((j, span) => {
            const text = $(span).text().trim();
            console.log(`      "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}"`);
          });
        }
        
        // Look for divs with specific attributes that might indicate question containers
        const questionDivs = $container.find('div[role], div[jsname], div[data-item-id]');
        if (questionDivs.length > 0) {
          console.log(`    Found ${questionDivs.length} divs with special attributes`);
        }
        
        $container = $container.parent();
        level++;
      }
    }
  });
  
  // Also look for any elements with common Google Forms patterns
  console.log('\n=== Looking for common Google Forms patterns ===');
  
  const patterns = [
    '[role="listitem"]',
    '[role="group"]',
    '[jsname]',
    '[data-item-id]',
    '.freebirdFormviewerViewItemsItemItem',
    '.freebirdFormviewerViewNumberedItemContainer'
  ];
  
  patterns.forEach(pattern => {
    const elements = $(pattern);
    console.log(`${pattern}: ${elements.length} elements`);
    
    if (elements.length > 0 && elements.length < 10) {
      elements.each((i, el) => {
        const $el = $(el);
        const text = $el.text().trim();
        console.log(`  ${i + 1}. "${text.substring(0, 100)}${text.length > 100 ? '...' : ''}"`);
      });
    }
  });
  
} catch (error) {
  console.error('Error:', error.message);
}