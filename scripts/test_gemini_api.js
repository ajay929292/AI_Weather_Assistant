/**
 * AI Weather Assistant - Pre-flight Google Gemini API Validator
 * 
 * Usage:
 *   node scripts/test_gemini_api.js <API_KEY>
 * 
 * Example:
 *   node scripts/test_gemini_api.js AIzaSy...
 */

const https = require('https');

const apiKey = process.argv[2] || process.env.GEMINI_API_KEY;

if (!apiKey || apiKey === 'your_google_gemini_api_key_here') {
  console.error('\x1b[31m[ERROR] Please provide a valid Google Gemini API Key.\x1b[0m');
  console.log('Get your free API key at: https://aistudio.google.com/app/apikey');
  console.log('Usage: node scripts/test_gemini_api.js <YOUR_GEMINI_API_KEY>');
  process.exit(1);
}

console.log('\x1b[36m[TEST] Verifying Google Gemini API connection (Model: gemini-1.5-flash)...\x1b[0m');

const postData = JSON.stringify({
  contents: [
    {
      parts: [
        { text: "Respond with the word 'CONNECTED' if you receive this message." }
      ]
    }
  ]
});

const options = {
  hostname: 'generativelanguage.googleapis.com',
  path: `/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = https.request(options, (res) => {
  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    try {
      const json = JSON.parse(data);
      if (res.statusCode === 200) {
        const reply = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        console.log('\x1b[32m[SUCCESS] Google Gemini API connection verified!\x1b[0m');
        console.log(`Gemini Response: "${reply}"`);
        console.log('\x1b[32m✔ Your Gemini API Key is active and ready for n8n AI Agent integration.\x1b[0m');
      } else {
        console.error(`\x1b[31m[API ERROR ${res.statusCode}] ${json.error?.message || 'Authentication or quota failure'}\x1b[0m`);
      }
    } catch (err) {
      console.error('\x1b[31m[ERROR] Failed to parse Gemini response:\x1b[0m', err.message);
    }
  });
});

req.on('error', (err) => {
  console.error('\x1b[31m[NETWORK ERROR] Could not connect to Google Generative Language API:\x1b[0m', err.message);
});

req.write(postData);
req.end();
