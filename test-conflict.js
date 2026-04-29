const http = require('http');

const postData = JSON.stringify({
  venue: '69e88f3ab3b32bb87ef7415a',
  facultyName: 'Prof. Johnson',
  purpose: 'Department Meeting',
  date: '2026-04-22',
  startTime: '09:30',
  endTime: '10:30'
});

const options = {
  hostname: 'localhost',
  port: 5000,
  path: '/api/bookings',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = http.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    console.log('Status:', res.statusCode);
    console.log('Response:', data);
  });
});

req.on('error', (e) => console.error('Error:', e.message));
req.write(postData);
req.end();