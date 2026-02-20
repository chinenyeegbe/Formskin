import * as fs from 'fs';

function main() {
    const data = JSON.parse(fs.readFileSync('fb-data.json', 'utf8'));
    const items = data[1][1];

    items.forEach((item: any, idx: number) => {
        const title = item[1];
        const type = item[3];
        const questionData = item[4]; // Array of questions entries (usually length 1 for single questions, more for grids)

        console.log(`\n[Idx ${idx}] Type: ${type}, Title: "${title}"`);

        if (type !== 8 && questionData && questionData[0]) {
            const entryId = questionData[0][0]; // Entry ID
            const required = questionData[0][2] === 1;
            const optionsArray = questionData[0][1];

            console.log(`  Entry ID: ${entryId}, Required: ${required}`);
            if (optionsArray) {
                console.log(`  Options Count: ${optionsArray.length}`);
                optionsArray.forEach((opt: any, oIdx: number) => {
                    console.log(`    Opt ${oIdx}: "${opt[0]}" -> GoToSection: ${opt[5]} (Next Action: ${opt[4]})`);
                });
            }
        } else if (type === 8) {
            console.log(`  -> This is a Section / Page break!`);
            // Section action: item[8] or item[5] might indicate "continue to next section" or "go to section X"
            console.log(`  -> Go To: ${item[4]} / ${item[5]} / ${item[6]} / ${item[8]}`);
        }
    });
}

main();
