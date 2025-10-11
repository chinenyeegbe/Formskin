const fs = require('fs');
const cheerio = require('cheerio');

// Read the real form HTML
const html = fs.readFileSync('real-form.html', 'utf8');
const $ = cheerio.load(html);

console.log('=== DEBUGGING CONTAINER RADIOGROUP FINDING ===');

// Find all listitem elements with sentinel fields (mimicking the parser logic)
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
      console.log(`Container: listitem element`);
      
      // This is the exact logic from parseQuestionFromEntry
      const $container = $listItem;
      
      // Check for radiogroup within this container
      const radioGroup = $container.find('[role="radiogroup"]');
      console.log(`Radiogroup found in container: ${radioGroup.length > 0 ? 'YES' : 'NO'}`);
      
      if (radioGroup.length > 0) {
        console.log(`Radiogroup HTML (first 200 chars): ${radioGroup.html().substring(0, 200)}...`);
        
        // Check for radio elements within the radiogroup
        const radioElements = radioGroup.find('[role="radio"]');
        console.log(`Radio elements found in radiogroup: ${radioElements.length}`);
        
        if (radioElements.length > 0) {
          radioElements.each((i, radioEl) => {
            const $radio = $(radioEl);
            const dataValue = $radio.attr('data-value');
            const ariaLabel = $radio.attr('aria-label');
            const text = $radio.text().trim();
            
            console.log(`  Radio ${i + 1}: data-value="${dataValue}", aria-label="${ariaLabel}", text="${text}"`);
          });
        } else {
          console.log('  No radio elements found within radiogroup');
          
          // Let's check what's actually inside the radiogroup
          console.log('  Radiogroup children:');
          radioGroup.children().each((i, child) => {
            const $child = $(child);
            const tagName = child.tagName;
            const role = $child.attr('role');
            const classes = $child.attr('class');
            console.log(`    Child ${i + 1}: <${tagName}> role="${role}" class="${classes}"`);
          });
        }
      } else {
        console.log('No radiogroup found in container');
        
        // Let's see what role elements are in the container
        const roleElements = $container.find('[role]');
        console.log(`Found ${roleElements.length} elements with role attribute:`);
        roleElements.each((i, roleEl) => {
          const role = $(roleEl).attr('role');
          console.log(`  Element ${i + 1}: role="${role}"`);
        });
      }
    }
  }
});

console.log('\n=== SUMMARY ===');
console.log('This script debugs the exact container structure and radiogroup finding logic.');