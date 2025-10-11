const fs = require('fs');
const cheerio = require('cheerio');

// Read the real form HTML
const html = fs.readFileSync('real-form.html', 'utf8');
const $ = cheerio.load(html);

console.log('=== DEBUGGING LISTITEM PARSING ===');

// Check for listitem elements
const listItems = $('[role="listitem"]');
console.log(`Found ${listItems.length} listitem elements`);

if (listItems.length > 0) {
  console.log('\n=== ANALYZING EACH LISTITEM ===');
  
  listItems.each((index, element) => {
    const $listItem = $(element);
    
    console.log(`\n--- Listitem ${index + 1} ---`);
    
    // Check for sentinel fields
    const sentinelFields = $listItem.find('[name*="entry."][name$="_sentinel"]');
    console.log(`Sentinel fields found: ${sentinelFields.length}`);
    
    if (sentinelFields.length > 0) {
      sentinelFields.each((i, sentinelEl) => {
        const entryName = $(sentinelEl).attr('name');
        console.log(`  Sentinel ${i + 1}: ${entryName}`);
      });
      
      // Look for question text in various ways
      const textSelectors = [
        '[role="heading"]',
        '.M7eMe',
        '.Xb9hP',
        '.freebirdFormviewerComponentsQuestionBaseTitle',
        '.exportItemTitle'
      ];
      
      console.log('Looking for question text...');
      for (const selector of textSelectors) {
        const foundText = $listItem.find(selector).first().text().trim();
        if (foundText) {
          console.log(`  Found text with "${selector}": "${foundText}"`);
        }
      }
      
      // Look for spans with meaningful text
      const questionTextSpans = $listItem.find('span').filter((i, el) => {
        const spanText = $(el).text().trim();
        return spanText.length > 5 && spanText.length < 200 && 
               !spanText.includes('*') && 
               !spanText.match(/^\d+$/) &&
               !spanText.includes('Required question');
      });
      
      console.log(`Found ${questionTextSpans.length} potential question text spans:`);
      questionTextSpans.each((i, spanEl) => {
        const spanText = $(spanEl).text().trim();
        console.log(`  Span ${i + 1}: "${spanText}"`);
      });
      
      // Look for role attributes that might indicate question type
      const roleElements = $listItem.find('[role]');
      console.log(`Found ${roleElements.length} elements with role attributes:`);
      roleElements.each((i, roleEl) => {
        const role = $(roleEl).attr('role');
        const tagName = roleEl.tagName;
        console.log(`  ${tagName}[role="${role}"]`);
      });
      
    } else {
      console.log('  No sentinel fields - checking for other input types');
      
      // Check for actual input fields
      const inputs = $listItem.find('input, select, textarea');
      console.log(`  Found ${inputs.length} input elements:`);
      inputs.each((i, inputEl) => {
        const $input = $(inputEl);
        const type = $input.attr('type') || inputEl.tagName.toLowerCase();
        const name = $input.attr('name') || 'no-name';
        console.log(`    ${type}: name="${name}"`);
      });
      
      // Check for text content
      const textContent = $listItem.text().trim();
      if (textContent && textContent.length < 200) {
        console.log(`  Text content: "${textContent}"`);
      }
    }
  });
} else {
  console.log('No listitem elements found!');
}

console.log('\n=== SUMMARY ===');
console.log(`Total listitem elements: ${listItems.length}`);
const listitems_with_sentinels = listItems.filter((i, el) => {
  return $(el).find('[name*="entry."][name$="_sentinel"]').length > 0;
}).length;
console.log(`Listitems with sentinel fields: ${listitems_with_sentinels}`);