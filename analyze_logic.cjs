const fs = require('fs');

async function analyze() {
    const url = 'https://docs.google.com/forms/d/e/1FAIpQLSdhET0OtnAhE6aD85y2mwsaV-513MNvVJuZ0KyC6mV1Ly0lmg/viewform?usp=dialog';

    console.log(`Fetching ${url}...`);
    const response = await fetch(url);
    const html = await response.text();

    const scriptMatch = html.match(/var FB_PUBLIC_LOAD_DATA_ = (\[[\s\S]*?\]);/);
    if (!scriptMatch) {
        console.log('No FB_PUBLIC_LOAD_DATA_ found');
        return;
    }

    const data = JSON.parse(scriptMatch[1]);
    const questions = data[1][1];

    console.log(`Found ${questions.length} items.`);

    questions.forEach((q, i) => {
        // q[3] is type
        const type = q[3];
        const text = q[1];

        // Type 8 is section header
        if (type === 8) {
            console.log(`[Section] ${text} (ID: ${q[0]})`);
            return;
        }

        console.log(`[Question ${i}] ${text} (Type: ${type})`);

        // Options are usually in q[4][0][1]
        if (q[4] && q[4][0] && q[4][0][1]) {
            const options = q[4][0][1];
            options.forEach((opt, optIdx) => {
                // Option structure: [text, null, null, null, goToSectionId]
                // goToSectionId: 
                //  - undefined/null: continue
                //  - -2: submit ?? (Need to verify)
                //  - string/number: section ID
                console.log(`  Option ${optIdx}: "${opt[0]}" -> Action: ${opt[2]}, Section: ${opt[4]}`);
            });
        }
    });
}

analyze().catch(console.error);
