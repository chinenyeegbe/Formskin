
import { GoogleFormParser } from '../server/form-parser';

const sampleHtml = `
<!DOCTYPE html>
<html>
<body>
    <div class="freebirdFormviewerViewHeaderTitle">Test Form Title</div>
    <div class="freebirdFormviewerViewHeaderDescription">This is a test description</div>
    <form action="https://docs.google.com/forms/d/e/12345/formResponse">
    </form>
    <script>
    // Valid JS data structure to ensure at least one question is found
    var FB_PUBLIC_LOAD_DATA_ = [null, [null, [
        [123456, "Question 1", null, 0, [[123456, null, null, null, null]]]
    ]]];
    </script>
</body>
</html>
`;

async function testParser() {
    console.log('Testing GoogleFormParser metadata extraction...');
    
    // Constructor signature is (html: string, formId: string)
    const parser = new GoogleFormParser(sampleHtml, '12345');
    
    try {
        const result = parser.parse();
        console.log('Extracted Title:', result.title);
        console.log('Extracted Description:', result.description);
        
        if (result.title === 'Test Form Title' && result.description === 'This is a test description') {
            console.log('✅ SUCCESS: Metadata correctly extracted.');
        } else {
            console.log('❌ FAILURE: Metadata mismatch.');
            console.log('Expected: "Test Form Title" / "This is a test description"');
        }
    } catch (error: any) {
        console.error('Error parsing form:', error.message);
        // Even if it fails to find questions, we want to know if it found title/description
        // But the error is thrown after extraction.
        // We can't access title/description if it throws.
        // So we MUST make it find a question.
    }
}

testParser();
