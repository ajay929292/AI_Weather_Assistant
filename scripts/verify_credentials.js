/**
 * AI Weather Assistant - Unified Credential Verification Suite
 * Checks both Groq API and OpenWeatherMap API credentials.
 * 
 * Usage:
 *   node scripts/verify_credentials.js [GROQ_KEY] [OPENWEATHER_KEY]
 * Or configure .env and run:
 *   npm run verify:credentials
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

// Simple .env parser without external dependencies
function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        const [key, ...vals] = trimmed.split('=');
        if (key && vals.length) {
          process.env[key.trim()] = vals.join('=').trim();
        }
      }
    }
  }
}

loadEnv();

const groqKey = process.argv[2] || process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY;
const weatherKey = process.argv[3] || process.env.OPENWEATHER_API_KEY;

console.log('====================================================');
console.log('       🌦️ AI Weather Agent - Credentials Check');
console.log('====================================================\n');

let testsCompleted = 0;
const totalTests = 2;

function checkCompletion() {
  testsCompleted++;
  if (testsCompleted === totalTests) {
    console.log('\n====================================================');
    console.log('Creds Verification Complete. Ready for n8n Workflow!');
    console.log('====================================================');
  }
}

// 1. Check Groq
if (!groqKey || groqKey === 'your_groq_api_key_here') {
  console.log('1. Groq API:            \x1b[33m[MISSING]\x1b[0m (Provide key via .env or argument)');
  checkCompletion();
} else {
  const postData = JSON.stringify({
    model: "gpt-oss-120b",
    messages: [{ role: "user", content: "Ping" }],
    max_tokens: 5
  });

  const req = https.request({
    hostname: 'api.groq.com',
    path: '/openai/v1/chat/completions',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${groqKey}`,
      'Content-Length': Buffer.byteLength(postData)
    }
  }, (res) => {
    if (res.statusCode === 200) {
      console.log('1. Groq API:            \x1b[32m✔ [VALID & CONNECTED]\x1b[0m (gpt-oss-120b)');
    } else {
      console.log(`1. Groq API:            \x1b[31m✖ [FAILED - Status ${res.statusCode}]\x1b[0m`);
    }
    checkCompletion();
  });
  req.on('error', () => {
    console.log('1. Groq API:            \x1b[31m✖ [NETWORK ERROR]\x1b[0m');
    checkCompletion();
  });
  req.write(postData);
  req.end();
}

// 2. Check OpenWeatherMap
if (!weatherKey || weatherKey === 'your_openweathermap_api_key_here') {
  console.log('2. OpenWeatherMap API:  \x1b[33m[MISSING]\x1b[0m (Provide key via .env or argument)');
  checkCompletion();
} else {
  https.get(`https://api.openweathermap.org/data/2.5/weather?q=Mumbai&units=metric&appid=${weatherKey}`, (res) => {
    if (res.statusCode === 200) {
      console.log('2. OpenWeatherMap API:  \x1b[32m✔ [VALID & CONNECTED]\x1b[0m (Live Telemetry Available)');
    } else if (res.statusCode === 401) {
      console.log('2. OpenWeatherMap API:  \x1b[31m✖ [401 UNAUTHORIZED]\x1b[0m (Key invalid or propagating)');
    } else {
      console.log(`2. OpenWeatherMap API:  \x1b[31m✖ [FAILED - Status ${res.statusCode}]\x1b[0m`);
    }
    checkCompletion();
  }).on('error', () => {
    console.log('2. OpenWeatherMap API:  \x1b[31m✖ [NETWORK ERROR]\x1b[0m');
    checkCompletion();
  });
}
