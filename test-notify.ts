
import { notifyTeam } from './server/utils/notify.js';

console.log('Testing notification system...');
notifyTeam('Test notification', { context: 'manual test' });
console.log('Notification test complete.');
