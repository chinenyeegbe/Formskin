import * as cheerio from 'cheerio';

async function main() {
    const url = 'https://docs.google.com/forms/d/e/1FAIpQLSdhET0OtnAhE6aD85y2mwsaV-513MNvVJuZ0KyC6mV1Ly0lmg/viewform';
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const html = await res.text();

    const $ = cheerio.load(html);

    console.log("Looking for common section roles or aria labels...");

    // Google Forms often use role="listitem" for both questions and section headers.
    // Section headers might have a specific aria-level or role="heading".
    const listItems = $('[role="listitem"]');
    console.log(`Found ${listItems.length} list items.`);

    listItems.each((i, el) => {
        const text = $(el).text().substring(0, 100).replace(/\n/g, ' ');
        const classes = $(el).attr('class') || '';

        // Look inside for headings
        const headings = $(el).find('[role="heading"]');
        const headingText = headings.length ? headings.first().text().substring(0, 50) : 'none';

        console.log(`Item ${i}: classes="${classes}", heading="${headingText}", text="${text}"`);

        // Check if it's considered a section header by the old selector
        const oldSelector = $(el).find('.freebirdFormviewerViewItemSectionheader, .freebirdFormviewerComponentsSectionheaderRoot');
        if (oldSelector.length) console.log(`  -> Matches old section header selector`);
    });

    // Find all role="heading" elements
    console.log('\nAll role="heading" elements:');
    $('[role="heading"]').each((i, el) => {
        const text = $(el).text().trim().substring(0, 50);
        const ariaLevel = $(el).attr('aria-level') || 'none';
        console.log(`Heading ${i}: level=${ariaLevel}, text="${text}"`);
    });
}

main();
