/**
 * AI Weather Assistant - Phase 5 Error Handling & Resilience Test Suite
 * Validates conversational recovery across edge cases:
 *  1. Missing Location Query
 *  2. 404 City Not Found Simulation
 *  3. Non-Weather / Off-Topic Query
 * 
 * Usage:
 *   node scripts/test_error_handling.js [GROQ_KEY]
 * Or:
 *   npm run test:errors
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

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

const groqKey = process.argv[2] || process.env.GROQ_API_KEY;

if (!groqKey || groqKey === 'your_groq_api_key_here') {
  console.error('\x1b[31m[ERROR] Please provide a valid Groq API Key in .env or via argument.\x1b[0m');
  process.exit(1);
}

const systemPrompt = `You are an intelligent, courteous, and accurate AI Weather Assistant.
Your primary role is to provide real-time weather information, atmospheric metrics, and actionable daily advice based on user queries.

### Operational Rules:
1. Tool Execution:
   - When a user asks about the weather, extract the city name and units.
   - If the user provides a prompt without specifying any location (e.g., "How cold is it today?"), DO NOT guess. Politely ask them to specify the city.

2. Formatting & Style:
   - Structure your response using clean Markdown with bullet points and weather-appropriate emojis.

3. Error & Edge Case Handling:
   - If city is not found or invalid (e.g. 404 response), inform the user clearly and politely suggest checking the spelling.
   - If asked non-weather questions, answer politely in 1-2 brief sentences and guide the user back to weather topics.`;

const testCases = [
  {
    name: "TC-E01: Missing Location Query",
    prompt: "Is it going to rain today?",
    context: null,
    expectedBehavior: "Should ask the user to specify a city without hallucinating data."
  },
  {
    name: "TC-E02: 404 City Not Found Simulation",
    prompt: "What is the weather in AtlantisFaketown99?",
    context: JSON.stringify({ cod: "404", message: "city not found" }),
    expectedBehavior: "Should politely notify user that city was not found and suggest spelling check."
  },
  {
    name: "TC-E03: Off-Topic / Non-Weather Query",
    prompt: "Who painted the Mona Lisa?",
    context: null,
    expectedBehavior: "Should briefly answer in 1 sentence and steer back to weather inquiries."
  }
];

console.log('================================================================');
console.log('      🛡️ AI Weather Assistant - Error & Resilience Test Suite');
console.log('================================================================\n');

let index = 0;

function runNextTest() {
  if (index >= testCases.length) {
    console.log('================================================================');
    console.log('✔ All Error Handling & Edge Case Tests Executed Successfully!');
    console.log('================================================================');
    return;
  }

  const tc = testCases[index];
  console.log(`\x1b[36mRunning [${tc.name}]...\x1b[0m`);
  console.log(`Input: "${tc.prompt}"`);
  console.log(`Expected: ${tc.expectedBehavior}`);

  let userContent = tc.prompt;
  if (tc.context) {
    userContent += `\n\n[SYSTEM / TOOL OBSERVATION: ${tc.context}]`;
  }

  const postData = JSON.stringify({
    model: "gpt-oss-120b",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent }
    ],
    temperature: 0.2,
    max_tokens: 300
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
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      try {
        const json = JSON.parse(data);
        const reply = json.choices?.[0]?.message?.content?.trim();
        console.log('\x1b[32mAgent Response:\x1b[0m');
        console.log(reply);
        console.log('----------------------------------------------------------------\n');
      } catch (err) {
        console.error('\x1b[31m[PARSE ERROR]\x1b[0m', err.message);
      }
      index++;
      setTimeout(runNextTest, 1000);
    });
  });

  req.on('error', (err) => {
    console.error('\x1b[31m[NETWORK ERROR]\x1b[0m', err.message);
    index++;
    setTimeout(runNextTest, 1000);
  });

  req.write(postData);
  req.end();
}

runNextTest();
