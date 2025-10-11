import fs from 'fs';

function extractJavaScriptData() {
  try {
    const html = fs.readFileSync('real-form.html', 'utf8');
    
    // Look for the JavaScript data that contains form structure
    const scriptMatch = html.match(/var FB_PUBLIC_LOAD_DATA_ = (\[.*?\]);/s);
    
    if (scriptMatch) {
      console.log('Found FB_PUBLIC_LOAD_DATA_');
      const jsonData = scriptMatch[1];
      
      try {
        const data = JSON.parse(jsonData);
        console.log('Successfully parsed JSON data');
        
        // The form data is typically in the first array element
        if (data && data.length > 0) {
          const formData = data[0];
          console.log('Form data structure:', typeof formData);
          
          // Look for questions array (usually nested deep in the structure)
          function findQuestions(obj, path = '', depth = 0) {
            if (depth > 10) return; // Prevent infinite recursion
            
            if (Array.isArray(obj)) {
              obj.forEach((item, index) => {
                if (Array.isArray(item) && item.length > 0) {
                  // Check if this looks like a question (has text and type info)
                  if (typeof item[1] === 'string' && item[1].includes('When faced with a tough decision')) {
                    console.log(`\nFound checkbox question at path: ${path}[${index}]`);
                    console.log('Question data:', JSON.stringify(item, null, 2));
                    
                    // Look for options in the question structure
                    if (item[4] && Array.isArray(item[4])) {
                      console.log('\nOptions structure found at item[4]:');
                      console.log(JSON.stringify(item[4], null, 2));
                    }
                  }
                  
                  // Also check for any string that contains checkbox option text
                  if (typeof item[1] === 'string' && (
                    item[1].includes('Logic and analysis') ||
                    item[1].includes('Gut feeling') ||
                    item[1].includes('Seek advice')
                  )) {
                    console.log(`\nFound potential option text at path: ${path}[${index}]`);
                    console.log('Item:', JSON.stringify(item, null, 2));
                  }
                }
                findQuestions(item, `${path}[${index}]`, depth + 1);
              });
            } else if (obj && typeof obj === 'object') {
              Object.keys(obj).forEach(key => {
                findQuestions(obj[key], `${path}.${key}`, depth + 1);
              });
            }
          }
          
          console.log('Searching for checkbox question and options...');
          findQuestions(formData);
          
          // Also try to find the questions array directly
          console.log('\nLooking for questions array in form structure...');
          if (formData[1] && Array.isArray(formData[1])) {
            console.log('Found potential questions array at formData[1]');
            formData[1].forEach((question, index) => {
              if (Array.isArray(question) && question[1] && typeof question[1] === 'string') {
                console.log(`Question ${index}: "${question[1]}"`);
                if (question[1].includes('When faced with a tough decision')) {
                  console.log('Full question data:', JSON.stringify(question, null, 2));
                }
              }
            });
          }
        }
      } catch (parseError) {
        console.error('Error parsing JSON:', parseError);
        console.log('Raw JSON data (first 500 chars):', jsonData.substring(0, 500));
      }
    } else {
      console.log('FB_PUBLIC_LOAD_DATA_ not found, looking for other patterns...');
      
      // Try other common patterns
      const patterns = [
        /var\s+\w+\s*=\s*(\[.*?\]);/gs,
        /window\.\w+\s*=\s*(\[.*?\]);/gs,
        /\[null,"When faced with a tough decision[^"]*"[^\]]*\]/g
      ];
      
      patterns.forEach((pattern, index) => {
        const matches = html.match(pattern);
        if (matches) {
          console.log(`Pattern ${index + 1} found ${matches.length} matches`);
          matches.slice(0, 3).forEach((match, i) => {
            console.log(`Match ${i + 1}:`, match.substring(0, 200) + '...');
          });
        }
      });
    }
    
  } catch (error) {
    console.error('Error reading file:', error);
  }
}

extractJavaScriptData();