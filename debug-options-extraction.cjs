const fs = require('fs');
const cheerio = require('cheerio');

// Read the real form HTML
const html = fs.readFileSync('real-form.html', 'utf8');
const $ = cheerio.load(html);

console.log('=== DEBUGGING OPTIONS EXTRACTION ===');

// Find all listitem elements with sentinel fields
const listItems = $('[role="listitem"]');

listItems.each((index, element) => {
  const $listItem = $(element);
  const sentinelField = $listItem.find('[name*="entry."][name$="_sentinel"]');
  
  if (sentinelField.length > 0) {
    const entryName = sentinelField.attr('name');
    const entryMatch = entryName.match(/entry\.(\d+)_sentinel/);
    
    if (entryMatch) {
      const entryId = entryMatch[1];
      
      console.log(`\n--- Question ${index + 1} (Entry ID: ${entryId}) ---`);
      
      // Check for radiogroup
      const radioGroup = $listItem.find('[role="radiogroup"]');
      console.log(`Radiogroup found: ${radioGroup.length > 0 ? 'yes' : 'no'}`);
      
      if (radioGroup.length > 0) {
        console.log('Analyzing radiogroup structure...');
        
        // Find radio elements
        const radioElements = radioGroup.find('[role="radio"]');
        console.log(`Found ${radioElements.length} radio elements:`);
        
        radioElements.each((i, radioEl) => {
          const $radio = $(radioEl);
          const radioText = $radio.text().trim();
          const radioHtml = $radio.html();
          
          console.log(`  Radio ${i + 1}:`);
          console.log(`    Text: "${radioText}"`);
          console.log(`    HTML length: ${radioHtml ? radioHtml.length : 0} chars`);
          
          // Look for nested spans or divs with text
          const textSpans = $radio.find('span, div').filter((j, spanEl) => {
            const spanText = $(spanEl).text().trim();
            return spanText.length > 0 && spanText.length < 100;
          });
          
          console.log(`    Found ${textSpans.length} text elements:`);
          textSpans.each((j, spanEl) => {
            const spanText = $(spanEl).text().trim();
            console.log(`      "${spanText}"`);
          });
        });
        
        // Also check for any data attributes or values
        console.log('Checking for data attributes...');
        radioElements.each((i, radioEl) => {
          const $radio = $(radioEl);
          const attrs = radioEl.attribs;
          console.log(`  Radio ${i + 1} attributes:`, Object.keys(attrs).filter(key => key.startsWith('data-')));
        });
      }
      
      // Check for any actual input elements with the entry ID
      const actualInputs = $(`[name="entry.${entryId}"]`).not('[name$="_sentinel"]');
      console.log(`Actual input elements found: ${actualInputs.length}`);
      
      if (actualInputs.length > 0) {
        actualInputs.each((i, inputEl) => {
          const $input = $(inputEl);
          const type = $input.attr('type');
          const value = $input.attr('value');
          console.log(`  Input ${i + 1}: type="${type}", value="${value}"`);
        });
      }
    }
  }
});

console.log('\n=== SUMMARY ===');
console.log('This script analyzes the structure of multiple choice questions in the real Google Form HTML.');