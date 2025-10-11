import { readFile } from 'node:fs/promises';
import { GoogleFormParser } from './server/form-parser.ts';

async function testLinearScaleParsing() {
  try {
    console.log('[DEBUG] Loading test form HTML...');
    const html = await readFile('test-form.html', 'utf8');
    
    console.log('[DEBUG] Creating parser instance...');
    const parser = new GoogleFormParser(html, 'test-form');
    
    console.log('[DEBUG] Parsing form...');
    const parsed = parser.parse();
    
    console.log('\n=== PARSED FORM RESULTS ===');
    console.log('Title:', parsed.title);
    console.log('Description:', parsed.description);
    console.log('Total questions:', parsed.questions.length);
    console.log('Sections:', parsed.sections?.length || 0);
    
    console.log('\n=== QUESTIONS BY TYPE ===');
    const questionsByType = parsed.questions.reduce((acc: Record<string, number>, q) => {
      acc[q.type] = (acc[q.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    console.log(questionsByType);
    
    console.log('\n=== LINEAR SCALE QUESTIONS ===');
    const linearScaleQuestions = parsed.questions.filter(q => q.type === 'linear_scale');
    linearScaleQuestions.forEach((q, i) => {
      console.log(`\nLinear Scale ${i + 1}:`);
      console.log('  Text:', q.text);
      console.log('  Field name:', (q as any).fieldName);
      console.log('  Required:', q.required);
      console.log('  Options count:', q.options?.length || 0);
      if (q.options) {
        console.log('  Options:');
        q.options.forEach(opt => {
          console.log(`    ${opt.value}: "${opt.text}"`);
        });
      }
    });
    
    console.log('\n=== RATING QUESTIONS (for comparison) ===');
    const ratingQuestions = parsed.questions.filter(q => q.type === 'rating');
    ratingQuestions.forEach((q, i) => {
      console.log(`\nRating ${i + 1}:`);
      console.log('  Text:', q.text);
      console.log('  Options count:', q.options?.length || 0);
      if (q.options) {
        console.log('  Options:');
        q.options.forEach(opt => {
          console.log(`    ${opt.value}: "${opt.text}"`);
        });
      }
    });
    
  } catch (error: any) {
    console.error('[ERROR] Failed to test linear scale parsing:', error.message);
    console.error('Stack:', error.stack);
  }
}

testLinearScaleParsing();