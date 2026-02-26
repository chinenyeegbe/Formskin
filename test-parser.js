const { execSync } = require('child_process');
const url = "https://docs.google.com/forms/d/e/1FAIpQLSdhET0OtnAhE6aD85y2mwsaV-513MNvVJuZ0KyC6mV1Ly0lmg/viewform?usp=dialog";
const html = execSync(`curl -s "${url}"`).toString();
const match = html.match(/var FB_PUBLIC_LOAD_DATA_ = (\[[\s\S]*?\]);/);
if (match) {
  const data = JSON.parse(match[1]);
  console.log("Title data[1][8]:", data[1][8]);
  console.log("Description data[1][0]:", data[1][0]);
  console.log("Title data[8]:", data[8]);
  console.log("Description data[0]:", data[0]);
  
  // print structure of data[1] broadly
  console.log("data[1] length:", data[1].length);
  for (let i = 0; i < Math.min(data[1].length, 10); i++) {
     console.log(`data[1][${i}]:`, typeof data[1][i] === 'string' ? data[1][i].substring(0, 50) : typeof data[1][i]);
  }
} else {
  console.log("No FB_PUBLIC_LOAD_DATA_ found");
}
