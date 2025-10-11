const fs = require('fs');
const { exec } = require('child_process');

function testRealForm() {
  try {
    // Read the saved real form HTML
    const htmlContent = fs.readFileSync('real-form.html', 'utf8');
    
    // Create a temporary JSON file with the request data
    const requestData = {
      html: htmlContent,
      debug: true
    };
    
    fs.writeFileSync('temp-request.json', JSON.stringify(requestData));
    
    // Use curl to send the request
    const curlCommand = `curl -X POST http://localhost:3000/api/test-parse -H "Content-Type: application/json" -d @temp-request.json`;
    
    exec(curlCommand, (error, stdout, stderr) => {
      // Clean up temp file
      try {
        fs.unlinkSync('temp-request.json');
      } catch (e) {}
      
      if (error) {
        console.error('Error testing real form:', error.message);
        return;
      }
      
      try {
        const response = JSON.parse(stdout);
        console.log('Real form parse result:');
        console.log(JSON.stringify(response, null, 2));
        
        if (response.success && response.form.questions.length > 0) {
          console.log('\n✅ Successfully parsed questions from real form!');
          console.log(`Found ${response.form.questions.length} questions:`);
          response.form.questions.forEach((q, i) => {
            console.log(`${i + 1}. ${q.text} (${q.type})`);
          });
        } else {
          console.log('\n❌ No questions found in real form');
        }
      } catch (parseError) {
        console.error('Error parsing response:', parseError.message);
        console.log('Raw response:', stdout);
      }
    });
    
  } catch (error) {
    console.error('Error reading real form:', error.message);
  }
}

testRealForm();