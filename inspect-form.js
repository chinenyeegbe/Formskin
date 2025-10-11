import fs from 'fs';

const url = 'https://docs.google.com/forms/d/e/1FAIpQLSdi2aSEp4AlJuVpoUOApBzerAOjLdyMgAGKCYXIervNMqRWmg/viewform';

try {
  const response = await fetch(url);
  const html = await response.text();
  
  // Save the HTML to a file for inspection
  fs.writeFileSync('real-form.html', html);
  console.log('Real form HTML saved to real-form.html');
  
  // Look for question-related classes
  const cheerio = await import('cheerio');
  const $ = cheerio.load(html);
  
  console.log('\nLooking for question containers:');
  console.log('freebirdFormviewerViewNumberedItemContainer:', $('.freebirdFormviewerViewNumberedItemContainer').length);
  console.log('freebirdFormviewerViewItemsItemItem:', $('.freebirdFormviewerViewItemsItemItem').length);
  console.log('freebirdFormviewerViewItemList:', $('.freebirdFormviewerViewItemList').length);
  
  // Look for any elements with "question" in the class name
  const questionElements = $('[class*="question" i]');
  console.log('\nElements with "question" in class name:', questionElements.length);
  
  // Look for form elements
  const inputs = $('input, textarea, select');
  console.log('Total form inputs:', inputs.length);
  
  // Look for elements with entry names
  const entryElements = $('[name*="entry."]');
  console.log('Elements with entry names:', entryElements.length);
  
} catch (error) {
  console.error('Error:', error);
}