const fs = require('fs');
const https = require('https');

// Fetch the form HTML
https.get('https://docs.google.com/forms/d/e/1FAIpQLSf5E14owMRIKU7U4CMz_M1ARwJpRtHlxMtoAmnd6sn3wppIzw/viewform', (res) => {
  let html = '';
  res.on('data', (chunk) => html += chunk);
  res.on('end', () => {
    // Extract JavaScript data
    const jsDataMatch = html.match(/var FB_PUBLIC_LOAD_DATA_ = (\[.*?\]);/);
    if (jsDataMatch) {
      try {
        const jsData = JSON.parse(jsDataMatch[1]);
        console.log('Found JavaScript data structure');
        
        // Navigate to questions array
        const questionsArray = jsData[1]?.[1];
        if (Array.isArray(questionsArray)) {
          console.log(`Found ${questionsArray.length} questions in JS data`);
          
          // Find the "tough decision" question
          for (let i = 0; i < questionsArray.length; i++) {
            const questionData = questionsArray[i];
            if (Array.isArray(questionData) && questionData.length > 1) {
              const questionTitle = questionData[1];
              
              if (typeof questionTitle === 'string' && 
                  questionTitle.toLowerCase().includes('tough decision')) {
                
                console.log(`\nFound question at index ${i}:`);
                console.log(`Title: "${questionTitle}"`);
                console.log(`Full structure:`, JSON.stringify(questionData, null, 2));
                
                // Check for options at different locations
                console.log('\nChecking for options at questionData[4]:');
                console.log(JSON.stringify(questionData[4], null, 2));
                
                if (questionData[4] && questionData[4][0]) {
                  console.log('\nChecking questionData[4][0]:');
                  console.log(JSON.stringify(questionData[4][0], null, 2));
                  
                  if (questionData[4][0][1]) {
                    console.log('\nFound options at questionData[4][0][1]:');
                    console.log(JSON.stringify(questionData[4][0][1], null, 2));
                  }
                }
                break;
              }
            }
          }
        }
      } catch (error) {
        console.error('Error parsing JavaScript data:', error);
      }
    } else {
      console.log('No JavaScript data found');
    }
  });
}).on('error', (err) => {
  console.error('Error fetching form:', err);
});
