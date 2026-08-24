/**
 * AI Weather Assistant - Pre-flight OpenAI API Validator
 * 
 * Usage:
 *   node scripts/test_openai_api.js <API_KEY>
 * 
 * Example:
 *   node scripts/test_openai_api.js sk-proj-...
 */

const https = require('https');

const apiKey = process.argv[2] || process.env.OPENAI_API_KEY;

if (!apiKey || apiKey === 'your_openai_api_key_here') {
  console.error('\x1b[31m[ERROR] Please provide a valid OpenAI API Key.\x1b[0m');
  console.log('Get your API key at: https://platform.openai.com/api-keys');
  console.log('Usage: node scripts/test_openai_api.js <YOUR_OPENAI_API_KEY>');
  process.exit(1);
}

console.log('\x1b[36m[TEST] Verifying OpenAI API connection (Model: gpt-4o-mini)...\x1b[0m');

const postData = JSON.stringify({
  model: "gpt-4o-mini",
  messages: [
    { role: "user", content: "Respond with the word 'CONNECTED' if you receive this message." }
  ],
  max_tokens: 10
});

const options = {
  hostname: 'api.openai.com',
  path: '/v1/chat/completions',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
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
        const reply = json.choices?.[0]?.message?.content?.trim();
        console.log('\x1b[32m[SUCCESS] OpenAI API connection verified!\x1b[0m');
        console.log(`OpenAI Response: "${reply}"`);
        console.log('\x1b[32m✔ Your OpenAI API Key is active and ready for n8n AI Agent integration.\x1b[0m');
      } else {
        console.error(`\x1b[31m[API ERROR ${res.statusCode}] ${json.error?.message || 'Authentication or quota failure'}\x1b[0m`);
      }
    } catch (err) {
      console.error('\x1b[31m[ERROR] Failed to parse OpenAI response:\x1b[0m', err.message);
    }
  });
});

req.on('error', (err) => {
  console.error('\x1b[31m[NETWORK ERROR] Could not connect to OpenAI API:\x1b[0m', err.message);
});

req.write(postData);
req.end();
