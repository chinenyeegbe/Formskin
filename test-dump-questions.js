import fs from 'fs';
fetch('http://localhost:5001/api/parse', {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify({ url: "https://docs.google.com/forms/d/e/1FAIpQLSdhET0OtnAhE6aD85y2mwsaV-513MNvVJuZ0KyC6mV1Ly0lmg/viewform" })
}).then(r => r.json()).then(data => {
  console.log(JSON.stringify(data.data.form.sections, null, 2));
  console.log("---");
  data.data.questions.forEach(q => {
    if (q.options) {
      console.log(`Question: ${q.text}`);
      q.options.forEach(o => console.log(`  Option: ${o.text} | goToSection: ${o.goToSection}`));
    }
  });
});
