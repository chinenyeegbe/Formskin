
import { GoogleFormParser } from "./server/form-parser";
import fetch from "node-fetch";

async function run() {
    const formId = "1FAIpQLSdhET0OtnAhE6aD85y2mwsaV-513MNvVJuZ0KyC6mV1Ly0lmg";
    const url = `https://docs.google.com/forms/d/e/${formId}/viewform`;

    console.log(`Fetching ${url}...`);
    const response = await fetch(url);
    const html = await response.text();

    const parser = new GoogleFormParser(html, formId);
    const parsed = parser.parse();

    console.log("Parsed Form Structure:");
    console.log(JSON.stringify(parsed, null, 2));
}

run().catch(console.error);
