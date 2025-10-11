const http = require('http');

const postData = JSON.stringify({
  url: "https://docs.google.com/forms/d/e/1FAIpQLSf5E14owMRIKU7U4CMz_M1ARwJpRtHlxMtoAmnd6sn3wppIzw/viewform",
  clearCache: true
});

const options = {
  hostname: 'localhost',
  port: 3001,
  path: '/api/parse',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = http.request(options, (res) => {
  let data = '';
  
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    try {
      const result = JSON.parse(data);
      console.log('First question:', JSON.stringify(result.data.questions[0], null, 2));
    } catch (error) {
      console.error('Error parsing response:', error);
      console.log('Raw response:', data);
    }
  });
});

req.on('error', (error) => {
  console.error('Request error:', error);
});

req.write(postData);
req.end();
