import cron from 'node-cron';
import { supabaseAdmin } from './supabase';

// Auto-archive expired anonymous forms (runs every hour)
export function scheduleFormArchiving() {
  cron.schedule('0 * * * *', async () => {
    try {
      console.log('[Cron] Running anonymous form archiving task...');
      
      // Find all anonymous forms older than 24 hours that aren't archived
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      
      const { data: expiredForms, error } = await supabaseAdmin
        .from('forms')
        .select('id, title, created_at')
        .eq('is_anonymous', true)
        .eq('is_archived', false)
        .lt('created_at', twentyFourHoursAgo);
      
      if (error) {
        console.error('[Cron] Error fetching expired forms:', error);
        return;
      }
      
      if (!expiredForms || expiredForms.length === 0) {
        console.log('[Cron] No expired forms to archive');
        return;
      }
      
      console.log(`[Cron] Found ${expiredForms.length} expired forms to archive`);
      
      // Archive expired forms
      const formIds = expiredForms.map(f => f.id);
      const { error: updateError } = await supabaseAdmin
        .from('forms')
        .update({ 
          is_archived: true,
          updated_at: new Date().toISOString()
        })
        .in('id', formIds);
      
      if (updateError) {
        console.error('[Cron] Error archiving forms:', updateError);
        return;
      }
      
      console.log(`[Cron] Successfully archived ${formIds.length} expired forms`);
      
      // TODO: Send email notifications if Zoho is configured
      // for (const form of expiredForms) {
      //   await sendFormExpiredEmail(form);
      // }
    } catch (error) {
      console.error('[Cron] Form archiving task failed:', error);
    }
  });
  
  console.log('[Cron] Form archiving task scheduled (runs hourly)');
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
        // TODO: Send expiry warning emails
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
      // TODO: Implement form scraper
      // This would search for public Google Forms and add them to discover_forms table
      console.log('[Cron] Form discovery task not yet implemented');
    } catch (error) {
      console.error('[Cron] Form discovery task failed:', error);
    }
  });
  
  console.log('[Cron] Form discovery task scheduled (runs daily at 2 AM)');
}

export function startCronJobs() {
  scheduleFormArchiving();
  scheduleExpiryWarnings();
  scheduleFormDiscovery();
  console.log('[Cron] All cron jobs started');
}
