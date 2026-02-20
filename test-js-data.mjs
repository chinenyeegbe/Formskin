import * as cheerio from 'cheerio';
import * as fs from 'fs';

async function main() {
    const url = 'https://docs.google.com/forms/d/e/1FAIpQLSdhET0OtnAhE6aD85y2mwsaV-513MNvVJuZ0KyC6mV1Ly0lmg/viewform';
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const html = await res.text();

    const $ = cheerio.load(html);

    let jsDataStr = '';
    $('script').each((i, el) => {
        const scriptContent = $(el).html() || '';
        if (scriptContent.includes('var FB_PUBLIC_LOAD_DATA_ = ')) {
            const match = scriptContent.match(/var FB_PUBLIC_LOAD_DATA_ = (\[.*?\]);\s*</s) ||
                scriptContent.match(/var FB_PUBLIC_LOAD_DATA_ = (\[.*\]);/);
            if (match && match[1]) {
                jsDataStr = match[1];
            }
        }
    });

    if (jsDataStr) {
        fs.writeFileSync('fb-data.json', jsDataStr);
        console.log('Saved FB_PUBLIC_LOAD_DATA_ to fb-data.json');
        const parsed = JSON.parse(jsDataStr);

        // The items (questions and sections) are usually in parsed[1][1]
        const items = parsed[1][1];
        console.log(`Found ${items?.length} items in the data array.`);

        items.forEach((item, idx) => {
            // item[3] is the type. 
            // 0 = short text
            // 1 = paragraph
            // 2 = multiple choice
            // 3 = dropdown
            // 4 = checkboxes
            // 5 = linear scale
            // 7 = grid
            // 8 = section header / page break
            // 9 = date
            // 10 = time
            console.log(`Item ${idx}: Title="${item[1]}", Type=${item[3]}`);
        });

    } else {
        console.log('Could not find FB_PUBLIC_LOAD_DATA_');
    }
}

main();
