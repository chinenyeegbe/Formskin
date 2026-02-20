import { log } from './server/utils/log.js';

async function testFetch() {
    let currentUrl = 'https://forms.gle/qyPhy8ts9TebjG7Q7';
    console.log('Testing', currentUrl);

    // Simulate what hono-routes doing
    const MAX_REDIRECTS = 5;
    for (let redirectCount = 0; redirectCount < MAX_REDIRECTS; redirectCount++) {
        console.log(`Fetch redirect ${redirectCount}: ${currentUrl}`);

        const response = await fetch(currentUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0'
            },
            redirect: 'manual'
        });

        console.log(`Response: ${response.status}`);

        if (response.status >= 300 && response.status < 400) {
            const location = response.headers.get('location');
            if (!location) {
                console.log('No location header');
                break;
            }
            currentUrl = location.startsWith('http')
                ? location
                : new URL(location, currentUrl).toString();
            console.log(`Redirect to: ${currentUrl}`);
            continue;
        }

        if (!response.ok) {
            console.log('Not OK:', response.status);
            return;
        }

        console.log('Success!', currentUrl);
        const html = await response.text();
        console.log('HTML size:', html.length);
        console.log('ID extracted from HTML?', html.includes('FB_PUBLIC_LOAD_DATA'));
        return;
    }
}

testFetch().catch(console.error);
