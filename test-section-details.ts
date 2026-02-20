import * as fs from 'fs';

function main() {
    const data = JSON.parse(fs.readFileSync('fb-data.json', 'utf8'));
    const items = data[1][1];

    items.forEach((item, idx) => {
        if (item[3] === 8) { // Section Header / Page Break
            console.log(`\n--- SECTION ${idx} ---`);
            console.log(`ID (item[0]):`, item[0]);
            console.log(`Title (item[1]):`, item[1]);
            console.log(`Description (item[2]):`, item[2]);
            console.log(`Type (item[3]):`, item[3]);
            console.log(`Unknown array (item[4]):`, JSON.stringify(item[4])); // this might be routing logic
            console.log(`Unknown string (item[5]):`, item[5]);
            console.log(`Page Break rules:`, JSON.stringify(item[8] || item[9] || item[10]));
        }

        // Check if there is conditional routing logic attached to options
        if (item[3] === 2 || item[3] === 3) {
            // Multiple choice / Dropdown
            const options = item[4]?.[0]?.[1];
            if (options) {
                options.forEach((opt: any, optIdx: number) => {
                    if (opt.length > 4) {
                        console.log(`\n--- ROUTING IN QUESTION ${idx} OPTION ${optIdx} ---`);
                        console.log(`Option "${opt[0]}" goes to section ID:`, opt[4], opt[5]);
                    }
                });
            }
        }
    });
}

main();
