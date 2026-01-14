
import { GoogleFormParser } from "./server/form-parser";
// import fetch from "node-fetch"; // Using native fetch

async function run() {
    const formId = "1FAIpQLSdhET0OtnAhE6aD85y2mwsaV-513MNvVJuZ0KyC6mV1Ly0lmg";
    const url = `https://docs.google.com/forms/d/e/${formId}/viewform`;

    console.log(`Fetching ${url}...`);
    const response = await fetch(url);
    const html = await response.text();

    // Create a custom parser or just inspect the JSON directly via a script modification
    // We'll just modify the parser locally effectively by reading the JS data ourselves here for debug
    const scriptMatch = html.match(/var FB_PUBLIC_LOAD_DATA_ = (\[[\s\S]*?\]);/);
    if (scriptMatch) {
        const jsData = JSON.parse(scriptMatch[1]);
        const questions = jsData[1][1];

        console.log("Searching for Grid questions (type 7)...");
        try {
            questions.forEach((q: any, i: number) => {
                if (q && q[3] === 7) {
                    console.log(`\n[DEBUG] Found Grid at index ${i}: "${q[1]}"`);
                    // Inspect the options/rows structure (item[4])
                    if (q[4]) {
                        console.log("Grid Configuration (item[4]):");
                        console.log(JSON.stringify(q[4], null, 2));
                    }
                }
            });
        } catch (err) {
            console.error("Error inspecting questions:", err);
        }
    } else {
        console.log("No JS data found.");
    }

    const parser = new GoogleFormParser(html, formId);
    const parsed = parser.parse();

    console.log("Parsed Form Structure:");
    console.log(JSON.stringify(parsed, null, 2));
}

run().catch(console.error);
```
