async function main() {
    const url = 'https://docs.google.com/forms/d/e/1FAIpQLSdhET0OtnAhE6aD85y2mwsaV-513MNvVJuZ0KyC6mV1Ly0lmg/viewform?t=' + Date.now();

    console.log('Parsing...');
    const parseRes = await fetch('http://localhost:5001/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, clearCache: true })
    });
    const parsed = await parseRes.json();
    if (!parsed.success) {
        console.error('Parse failed:', parsed);
        return;
    }
    console.log(`Parsed successfully. ID: ${parsed.data.form.id}`);

    console.log('Publishing...');
    const pubRes = await fetch('http://localhost:5001/api/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            form: parsed.data.form,
            questions: parsed.data.questions
        })
    });
    const published = await pubRes.json();
    console.log('Publish result:', published);
}

main();
