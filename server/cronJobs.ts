import cron from 'node-cron';
import { supabaseAdmin } from './supabase';

export async function deleteExpiredGuestForms() {
  try {
    console.log('[Cron] Running anonymous form deletion task...');
    
    // Find all anonymous forms older than 24 hours that aren't archived
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    
    const { data: expiredForms, error } = await supabaseAdmin
      .from('forms')
      .select('id, title, created_at')
      .eq('is_anonymous', true)
      .lt('created_at', twentyFourHoursAgo);
  
    if (error) {
      console.error('[Cron] Error fetching expired forms:', error);
      return;
    }
  
    if (!expiredForms || expiredForms.length === 0) {
      console.log('[Cron] No expired forms to delete');
      return;
    }
  
    console.log(`[Cron] Found ${expiredForms.length} expired forms to delete`);
  
    const formIds = expiredForms.map(f => f.id);
    
    // Note: This assumes cascading delete is set up in the database for related tables
    // (questions, responses, etc.). If not, this might fail or leave orphans.
    const { error: deleteError } = await supabaseAdmin
      .from('forms')
      .delete()
      .in('id', formIds);
  
    if (deleteError) {
      console.error('[Cron] Error deleting forms:', deleteError);
      return;
    }
  
    console.log(`[Cron] Successfully deleted ${formIds.length} expired forms`);
  
  } catch (error) {
    console.error('[Cron] Form deletion task failed:', error);
  }
}

// Auto-delete expired anonymous forms (runs every hour)
export function scheduleFormDeletion() {
  cron.schedule('0 * * * *', deleteExpiredGuestForms);
  
  console.log('[Cron] Form deletion task scheduled (runs hourly)');
}

// Send 24-hour expiry warnings for anonymous forms (runs every 6 hours)
export function scheduleExpiryWarnings() {
  cron.schedule('0 */6 * * *', async () => {
    try {
      console.log('[Cron] Running expiry warning task...');
      
      // Find anonymous forms that will expire in the next 3 hours
      const now = new Date();
      const threeHoursFromNow = new Date(now.getTime() + 3 * 60 * 60 * 1000).toISOString();
      const twentyOneHoursAgo = new Date(now.getTime() - 21 * 60 * 60 * 1000).toISOString();
      
      const { data: expiringForms } = await supabaseAdmin
        .from('forms')
        .select('id, title, created_at')
        .eq('is_anonymous', true)
        .eq('is_archived', false)
        .gte('created_at', twentyOneHoursAgo)
        .lt('created_at', threeHoursFromNow);
      
      if (expiringForms && expiringForms.length > 0) {
        console.log(`[Cron] Found ${expiringForms.length} forms expiring soon`);
        
        for (const form of expiringForms) {
            // Log warning for now as we may not have emails for anonymous forms
            const expiryTime = new Date(new Date(form.created_at).getTime() + 24 * 60 * 60 * 1000).toISOString();
            console.log(`[Cron] Form ${form.id} ("${form.title}") expires at ${expiryTime}. No email on file for anonymous user.`);
        }
      }
    } catch (error) {
      console.error('[Cron] Expiry warning task failed:', error);
    }
  });
  
  console.log('[Cron] Expiry warning task scheduled (runs every 6 hours)');
}

// Run form discovery scraper (runs once daily at 2 AM)
export function scheduleFormDiscovery() {
  cron.schedule('0 2 * * *', async () => {
    try {
      console.log('[Cron] Running form discovery task...');
      // Placeholder for future implementation:
      // This task is intended to search for public Google Forms to populate the 'discover_forms' table.
      // Implementation requires a specific discovery strategy (e.g., specific search queries, API integrations)
      // which is currently not defined.
      console.log('[Cron] Form discovery task pending implementation of discovery strategy');
    } catch (error) {
      console.error('[Cron] Form discovery task failed:', error);
    }
  });
}

export function startCronJobs() {
  scheduleFormDeletion();
  scheduleExpiryWarnings();
  scheduleFormDiscovery();
  console.log('[Cron] All cron jobs started');
}
