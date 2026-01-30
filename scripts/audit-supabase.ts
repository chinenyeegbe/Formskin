
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error("Missing Supabase credentials");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function main() {
  console.log("Auditing Supabase connection and schema...");

  const formId = "audit_test_form_" + Date.now();
  const questionId = "audit_test_question";
  const responseId = randomUUID();

  console.log(`Attempting to insert test response: ${responseId}`);

  const { data, error } = await supabase
    .from('responses')
    .insert({
      id: responseId,
      form_id: formId,
      question_id: questionId, // This validates the column exists
      value: "Audit Test Value",
      submitted_at: new Date()
    })
    .select()
    .single();

  if (error) {
    console.error("Insert failed:", error);
    if (error.message.includes('column "question_id" does not exist')) {
      console.error("CRITICAL: The 'question_id' column is missing from the 'responses' table.");
    }
  } else {
    console.log("Insert successful:", data);
    console.log("Supabase 'responses' table schema appears correct and accessible.");
    
    // Cleanup
    console.log("Cleaning up test data...");
    await supabase.from('responses').delete().eq('id', responseId);
    console.log("Cleanup done.");
  }
}

main().catch(console.error);
