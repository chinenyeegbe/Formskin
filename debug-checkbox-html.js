import { readFileSync } from 'fs';
import * as cheerio from 'cheerio';

async function debugCheckboxHTML() {
  try {
    // Read the saved HTML file instead of fetching
    const html = readFileSync('real-form.html', 'utf8');
    
    const $ = cheerio.load(html);
    
    // Find the checkbox question - try different approaches
    console.log('=== Finding Checkbox Question ===');
    
    // Approach 1: Find by text content
    const checkboxQuestion = $('*').filter((i, el) => {
      const text = $(el).text();
      return text.includes('When faced with a tough decision, do you rely more on:');
    });
    
    console.log('Found elements containing question text:', checkboxQuestion.length);
    
    if (checkboxQuestion.length > 0) {
      // Get the first match and find its container
      const firstMatch = checkboxQuestion.first();
      console.log('First match tag:', firstMatch.prop('tagName'));
      console.log('First match text:', firstMatch.text().substring(0, 100));
      
      // Try to find the listitem container
      let container = firstMatch.closest('[role="listitem"]');
      if (container.length === 0) {
        // If no listitem, try other containers
        container = firstMatch.closest('div');
      }
      
      console.log('\n=== Container Analysis ===');
      console.log('Container found:', container.length > 0);
      if (container.length > 0) {
        console.log('Container tag:', container.prop('tagName'));
        console.log('Container role:', container.attr('role'));
        
        // Look for all elements with role="checkbox" in the entire document
        const allCheckboxes = $('[role="checkbox"]');
        console.log('Total elements with role="checkbox" in document:', allCheckboxes.length);
        
        // Look for checkboxes within this container
        const containerCheckboxes = container.find('[role="checkbox"]');
        console.log('Checkboxes in container:', containerCheckboxes.length);
        
        if (containerCheckboxes.length > 0) {
          console.log('\n=== Checkbox Options Found ===');
          containerCheckboxes.each((i, el) => {
            const $el = $(el);
            const text = $el.text().trim();
            const dataValue = $el.attr('data-value');
            const dataAnswerValue = $el.attr('data-answer-value');
            const ariaLabel = $el.attr('aria-label');
            console.log(`  Checkbox ${i + 1}:`);
            console.log(`    Text: "${text}"`);
            console.log(`    data-value: "${dataValue}"`);
            console.log(`    data-answer-value: "${dataAnswerValue}"`);
            console.log(`    aria-label: "${ariaLabel}"`);
            console.log(`    HTML: ${$el.html()?.substring(0, 200)}`);
          });
        } else {
          // If no checkboxes found, let's look for other patterns
          console.log('\n=== Alternative Pattern Search ===');
          
          // Look for spans or divs that might be options
          const potentialOptions = container.find('span, div').filter((i, el) => {
            const $el = $(el);
            const text = $el.text().trim();
            return text.length > 0 && text.length < 50 && 
                   (text.includes('Logic') || text.includes('Intuition') || text.includes('Both'));
          });
          
          console.log('Potential option elements:', potentialOptions.length);
          if (potentialOptions.length > 0) {
            potentialOptions.each((i, el) => {
              const $el = $(el);
              console.log(`  Option ${i + 1}: "${$el.text().trim()}" (${el.tagName})`);
            });
          }
        }
        
        // Show a sample of the container HTML
        console.log('\n=== Container HTML Sample ===');
        const containerHtml = container.html();
        if (containerHtml) {
          console.log(containerHtml.substring(0, 1000) + '...');
        }
      }
    } else {
      console.log('No elements found containing the question text');
      
      // Let's search for any elements with role="checkbox" in the entire document
      const allCheckboxes = $('[role="checkbox"]');
      console.log('Total checkboxes in document:', allCheckboxes.length);
      
      if (allCheckboxes.length > 0) {
        console.log('\n=== All Checkboxes in Document ===');
        allCheckboxes.slice(0, 10).each((i, el) => {
          const $el = $(el);
          console.log(`Checkbox ${i + 1}: "${$el.text().trim()}"`);
        });
      }
    }
    
  } catch (error) {
    console.error('Error:', error);
  }
}

debugCheckboxHTML();