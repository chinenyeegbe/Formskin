const fs = require('fs');

// Read the debug HTML file
const html = fs.readFileSync('debug-form.html', 'utf8');

// Look for the specific question "b-When leading, do you:"
const questionMatch = html.match(/b-When leading, do you:[\s\S]*?(?=<div[^>]*class="[^"]*freebirdFormviewerViewItemsItemItem[^"]*"[^>]*>|$)/);

if (questionMatch) {
  console.log('Found grid question HTML structure:');
  console.log('='.repeat(80));
  
  // Extract just the relevant part
  const questionHtml = questionMatch[0];
  
  // Look for radio choices
  const radioChoices = questionHtml.match(/<div[^>]*freebirdFormviewerComponentsQuestionRadioChoice[^>]*>[\s\S]*?<\/div>/g);
  
  console.log(`Found ${radioChoices ? radioChoices.length : 0} radio choices`);
  
  if (radioChoices) {
    radioChoices.forEach((choice, index) => {
      // Extract the label text
      const labelMatch = choice.match(/freebirdFormviewerComponentsQuestionRadioLabel[^>]*>([^<]*)</);
      const valueMatch = choice.match(/value="([^"]*)"/);
      
      console.log(`Choice ${index + 1}:`);
      console.log(`  Label: ${labelMatch ? labelMatch[1].trim() : 'N/A'}`);
      console.log(`  Value: ${valueMatch ? valueMatch[1] : 'N/A'}`);
    });
  }
  
  // Look for grid structure
  const gridRows = questionHtml.match(/<div[^>]*freebirdFormviewerComponentsQuestionGridRow[^>]*>/g);
  console.log(`\nFound ${gridRows ? gridRows.length : 0} grid rows`);
  
  // Save the question HTML to a separate file for inspection
  fs.writeFileSync('debug-grid-question.html', questionHtml);
  console.log('\nSaved question HTML to debug-grid-question.html');
} else {
  console.log('Could not find the grid question in the HTML');
}
