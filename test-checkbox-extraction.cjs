const fs = require('fs');
const https = require('https');

// Simulate the extractCheckboxOptionsFromJS method
function extractCheckboxOptionsFromJS(jsFormData, questionText) {
  if (!jsFormData) {
    return [];
  }

  try {
    console.log(`[DEBUG] Searching for checkbox options for question: "${questionText}"`);
    
    // Navigate through the nested structure to find questions
    const questionsArray = jsFormData[1]?.[1];
    if (!Array.isArray(questionsArray)) {
      console.log(`[DEBUG] No questions array found in JS data`);
      return [];
    }

    console.log(`[DEBUG] Found ${questionsArray.length} questions in JS data`);

    // Find the question that matches our text
    for (let i = 0; i < questionsArray.length; i++) {
      const questionData = questionsArray[i];
      if (Array.isArray(questionData) && questionData.length > 1) {
        const questionTitle = questionData[1];
        const searchText = questionText.toLowerCase().replace(/[*]/g, '').trim();
        
        console.log(`[DEBUG] Checking question ${i}: "${questionTitle}"`);
        
        if (typeof questionTitle === 'string' && 
            questionTitle.toLowerCase().includes(searchText)) {
          
          console.log(`[DEBUG] Found matching question in JS data at index ${i}`);
          
          const options = [];
          
          if (questionData[4] && Array.isArray(questionData[4]) && 
              questionData[4][0] && Array.isArray(questionData[4][0]) &&
              questionData[4][0][1] && Array.isArray(questionData[4][0][1])) {
            
            const optionsArray = questionData[4][0][1];
            console.log(`[DEBUG] Found ${optionsArray.length} options in JS data`);
            
            for (const optionData of optionsArray) {
              if (Array.isArray(optionData) && optionData.length > 0) {
                const optionText = optionData[0];
                if (typeof optionText === 'string' && optionText.trim()) {
                  const decodedText = optionText
                    .replace(/&quot;/g, '"')
                    .replace(/&amp;/g, '&')
                    .replace(/&lt;/g, '<')
                    .replace(/&gt;/g, '>')
                    .replace(/&#39;/g, "'");
                  
                  options.push({
                    value: decodedText,
                    text: decodedText
                  });
                  
                  console.log(`[DEBUG] Added option: "${decodedText}"`);
                }
              }
            }
          }
          
          console.log(`[DEBUG] Extracted ${options.length} options from JS data`);
          return options;
        }
      }
    }
    
    console.log(`[DEBUG] No matching question found in JS data`);
    return [];
  } catch (error) {
    console.error('[DEBUG] Error extracting checkbox options from JS:', error);
    return [];
  }
}

// Fetch the form HTML and test
https.get('https://docs.google.com/forms/d/e/1FAIpQLSf5E14owMRIKU7U4CMz_M1ARwJpRtHlxMtoAmnd6sn3wppIzw/viewform', (res) => {
  let html = '';
  res.on('data', (chunk) => html += chunk);
  res.on('end', () => {
    const jsDataMatch = html.match(/var FB_PUBLIC_LOAD_DATA_ = (\[.*?\]);/);
    if (jsDataMatch) {
      try {
        const jsData = JSON.parse(jsDataMatch[1]);
        const options = extractCheckboxOptionsFromJS(jsData, "When faced with a tough decision, do you rely more on:");
        console.log('\nFinal result:', JSON.stringify(options, null, 2));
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
