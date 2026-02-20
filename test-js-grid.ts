import * as fs from 'fs';

function main() {
    const data = JSON.parse(fs.readFileSync('fb-data.json', 'utf8'));
    const items = data[1][1];

    items.forEach((item: any) => {
        if (item[3] === 7) {
            console.log('--- GRID QUESTION ---');
            console.log('Title:', item[1]);
            console.log('Item[4]:', JSON.stringify(item[4], null, 2));
        }
    });
}
main();
