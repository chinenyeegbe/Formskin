const fs = require('fs');
const cheerio = require('cheerio');

// Read the real form HTML
const html = fs.readFileSync('real-form.html', 'utf8');
const $ = cheerio.load(html);

console.log('=== EXAMINING DATA-VALUE ATTRIBUTES ===');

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
      const radioGroup = $listItem.find('[role="radiogroup"]');
      
      if (radioGroup.length > 0) {
        console.log(`\n--- Question ${index + 1} (Entry ID: ${entryId}) ---`);
        
        const radioElements = radioGroup.find('[role="radio"]');
        console.log(`Found ${radioElements.length} radio elements:`);
        
        radioElements.each((i, radioEl) => {
          const $radio = $(radioEl);
          const dataValue = $radio.attr('data-value');
          
          console.log(`  Radio ${i + 1}:`);
          console.log(`    data-value: "${dataValue}"`);
          
          // Look for text in various places within the radio element
          const directText = $radio.contents().filter(function() {
            return this.nodeType === 3; // Text nodes
          }).text().trim();
          
          console.log(`    Direct text: "${directText}"`);
          
          // Look for text in child elements
          const childTexts = [];
          $radio.find('*').each((j, child) => {
            const childText = $(child).contents().filter(function() {
              return this.nodeType === 3;
            }).text().trim();
            if (childText && childText.length > 0) {
              childTexts.push(childText);
            }
          });
          
          if (childTexts.length > 0) {
            console.log(`    Child texts: [${childTexts.map(t => `"${t}"`).join(', ')}]`);
          }
          
          // Look for aria-label
          const ariaLabel = $radio.attr('aria-label');
          if (ariaLabel) {
            console.log(`    aria-label: "${ariaLabel}"`);
          }
          
          // Look for title attribute
          const title = $radio.attr('title');
          if (title) {
            console.log(`    title: "${title}"`);
          }
        });
        
        // Also look for option labels outside the radio elements but within the radiogroup
        console.log('\nLooking for labels within radiogroup...');
        const labels = radioGroup.find('label, .option-label, [class*="label"], [class*="text"]');
        console.log(`Found ${labels.length} potential label elements`);
        
        labels.each((i, labelEl) => {
          const $label = $(labelEl);
          const labelText = $label.text().trim();
          if (labelText && labelText.length > 0 && labelText.length < 100) {
            console.log(`  Label ${i + 1}: "${labelText}"`);
          }
        });
      }
    }
  }
});

console.log('\n=== SUMMARY ===');
console.log('This script examines data-value attributes and searches for option text in various locations.');