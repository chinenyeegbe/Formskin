const fs = require('fs');

// Test with the comprehensive form URL provided by the user
const testUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSf5E14owMRIKU7U4CMz_M1ARwJpRtHlxMtoAmnd6sn3wppIzw/viewform?usp=dialog';

async function testComprehensiveForm() {
  try {
    console.log('Testing comprehensive form with 10 question types...');
    console.log('Form URL:', testUrl);
    
    // First, fetch the HTML from the form URL
    console.log('Fetching form HTML...');
    const formResponse = await fetch(testUrl);
    if (!formResponse.ok) {
      throw new Error(`Failed to fetch form: ${formResponse.status} ${formResponse.statusText}`);
    }
    const html = await formResponse.text();
    
    // Save the HTML for debugging
    fs.writeFileSync('comprehensive-form.html', html);
    console.log('Saved form HTML to comprehensive-form.html');
    
    // Now send the HTML to our parser
    const response = await fetch('http://localhost:3000/api/test-parse', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ html })
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result = await response.json();
    
    console.log('\nComprehensive form parse result:');
    console.log(JSON.stringify(result, null, 2));
    
    if (result.success && result.form) {
      console.log('\n✅ Successfully parsed questions from comprehensive form!');
      console.log(`Found ${result.form.questions.length} questions:`);
      
      result.form.questions.forEach((q, i) => {
        const optionsInfo = q.options ? ` (${q.options.length} options: ${q.options.map(o => o.text).join(', ')})` : '';
        console.log(`${i + 1}. ${q.text} (${q.type})${optionsInfo}`);
      });
      
      // Check for different question types
      const types = [...new Set(result.form.questions.map(q => q.type))];
      console.log(`\nQuestion types found: ${types.join(', ')}`);
      
      // Check for questions with options
      const questionsWithOptions = result.form.questions.filter(q => q.options && q.options.length > 0);
      console.log(`\nQuestions with options: ${questionsWithOptions.length}/${result.form.questions.length}`);
      
    } else {
      console.log('❌ Failed to parse comprehensive form');
      if (result.error) {
        console.log('Error:', result.error);
      }
    }
    
  } catch (error) {
    console.error('❌ Error testing comprehensive form:', error.message);
  }
}

testComprehensiveForm();