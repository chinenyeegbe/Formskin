async function main() {
    const url = 'https://docs.google.com/forms/d/e/1FAIpQLSdvjHDjbO4KdMV20I-_9PmGEByAPyBhD7SERnXFoCVxh7oJYg/viewform';
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const html = await res.text();

    const fbzxMatch = html.match(/name="fbzx"\s+value="([^"]+)"/);
    console.log('fbzx:', fbzxMatch?.[1]);

    const dataMatch = html.match(/var FB_PUBLIC_LOAD_DATA_ = (\[.+?\]);/);
    if (!dataMatch) return console.log('no meta data');

    const rawData = JSON.parse(dataMatch[1]);
    const questions = rawData[1]?.[1] || [];

    for (const q of questions) {
        const qId = q[0];
        const qTitle = q[1];
        const type = q[3];
        const parts = q[4] || [];

        for (const p of parts) {
            const entryId = p[0];
            if (entryId && entryId.toString() === '2037808477') {
                console.log('FOUND MATCH:');
                console.log('Question ID:', qId);
                console.log('Title:', qTitle);
                console.log('Type:', type);
                console.log('Required:', p[2]);
                return;
            }
        }
    }
    console.log('Not found in raw data.');
}
main();
