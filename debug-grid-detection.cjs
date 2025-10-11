const fs = require('fs');
const cheerio = require('cheerio');

// Read the debug HTML file
const html = fs.readFileSync('debug-form.html', 'utf8');
const $ = cheerio.load(html);

// Find the grid question
const questionMatch = html.match(/b-When leading, do you:[\s\S]*?(?=<div[^>]*class="[^"]*freebirdFormviewerViewItemsItemItem[^"]*"[^>]*>|$)/);

if (questionMatch) {
  const questionHtml = questionMatch[0];
  const $element = $(questionHtml);
  
  console.log('Grid detection analysis:');
  console.log('='.repeat(50));
  
  // Check for grid container
  const gridContainer = $element.find('.freebirdFormviewerComponentsQuestionGridContainer');
  console.log(`Grid container found: ${gridContainer.length > 0}`);
  
  // Check for radiogroups
  const radioGroups = $element.find('[role="radiogroup"]');
  console.log(`Number of radiogroups: ${radioGroups.length}`);
  
  if (radioGroups.length > 1) {
    console.log('Multiple radiogroups detected - this should be a grid!');
    
    // Check options in each group
    radioGroups.each((index, group) => {
      const $group = $(group);
      const options = $group.find('[data-value]');
      console.log(`Group ${index + 1}: ${options.length} options`);
      
      options.each((optIndex, option) => {
        const $option = $(option);
        const value = $option.attr('data-value');
        const ariaLabel = $option.attr('aria-label');
        console.log(`  Option ${optIndex + 1}: value="${value}", aria-label="${ariaLabel}"`);
      });
    });
  }
} else {
  console.log('Could not find the grid question');
}
