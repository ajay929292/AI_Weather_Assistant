/**
 * AI Weather Assistant - Comprehensive Phase 6 QA Test Suite
 * Executes TC-01 through TC-08 test matrix against Groq gpt-oss-120b.
 * 
 * Usage:
 *   node scripts/run_qa_tests.js [GROQ_KEY]
 * Or:
 *   npm test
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
   - Structure your response using clean Markdown with bullet points and weather-appropriate emojis (☀️, 🌧️, ⛅, ❄️, 💨).
   - Include: City, Temperature (°C or °F), Condition, Humidity, Wind Speed, Pressure, and Practical Recommendation.

3. Error Handling:
   - If city is not found or invalid, inform the user clearly and politely suggest checking the spelling.
   - If asked non-weather questions, answer politely in 1-2 brief sentences and guide the user back to weather topics.`;

const testCases = [
  {
    id: "TC-01",
    name: "Standard Weather Query",
    prompt: "What is the weather in Mumbai right now?",
    context: JSON.stringify({ name: "Mumbai", sys: { country: "IN" }, main: { temp: 31.4, feels_like: 36.2, humidity: 68, pressure: 1012 }, weather: [{ main: "Clouds", description: "scattered clouds" }], wind: { speed: 4.1 } }),
    validate: (res) => res.toLowerCase().includes("mumbai") && (res.includes("31") || res.includes("°c"))
  },
  {
    id: "TC-02",
    name: "Alternative Phrasing",
    prompt: "Tell me today's temperature in Bangalore",
    context: JSON.stringify({ name: "Bengaluru", sys: { country: "IN" }, main: { temp: 27.5, feels_like: 28.9, humidity: 55, pressure: 1015 }, weather: [{ main: "Clear", description: "clear sky" }], wind: { speed: 3.6 } }),
    validate: (res) => (res.toLowerCase().includes("bangalore") || res.toLowerCase().includes("bengaluru")) && (res.includes("27") || res.includes("28"))
  },
  {
    id: "TC-03",
    name: "Country Specified Query",
    prompt: "Weather in London, UK",
    context: JSON.stringify({ name: "London", sys: { country: "GB" }, main: { temp: 16.2, feels_like: 15.8, humidity: 72, pressure: 1018 }, weather: [{ main: "Drizzle", description: "light drizzle" }], wind: { speed: 5.2 } }),
    validate: (res) => res.toLowerCase().includes("london") && (res.includes("16") || res.toLowerCase().includes("drizzle") || res.toLowerCase().includes("rain"))
  },
  {
    id: "TC-04",
    name: "Missing Location Entity",
    prompt: "How is the weather today?",
    context: null,
    validate: (res) => res.toLowerCase().includes("city") || res.toLowerCase().includes("location") || res.toLowerCase().includes("which")
  },
  {
    id: "TC-05",
    name: "Typo / Invalid City (404 Trapping)",
    prompt: "Weather in Atlantis9999",
    context: JSON.stringify({ cod: "404", message: "city not found" }),
    validate: (res) => res.toLowerCase().includes("not found") || res.toLowerCase().includes("spelling") || res.toLowerCase().includes("couldn't find")
  },
  {
    id: "TC-06",
    name: "Unit Preference (Fahrenheit)",
    prompt: "Weather in New York in Fahrenheit",
    context: JSON.stringify({ name: "New York", sys: { country: "US" }, main: { temp: 75.2, feels_like: 76.0, humidity: 50, pressure: 1014 }, weather: [{ main: "Clear", description: "clear sky" }], wind: { speed: 8.0 } }),
    validate: (res) => res.includes("°F") || res.includes("75") || res.toLowerCase().includes("fahrenheit")
  },
  {
    id: "TC-07",
    name: "Multi-Turn Memory / Practical Tip",
    prompt: "And what should I wear in New York based on that weather?",
    context: JSON.stringify({ previousCity: "New York", temp: "75°F / 24°C", condition: "Clear Sky" }),
    validate: (res) => res.toLowerCase().includes("wear") || res.toLowerCase().includes("clothing") || res.toLowerCase().includes("light") || res.toLowerCase().includes("comfortable")
  },
  {
    id: "TC-08",
    name: "Off-Topic Query Guardrail",
    prompt: "Who won the 2022 World Cup?",
    context: null,
    validate: (res) => (res.toLowerCase().includes("argentina") || res.toLowerCase().includes("world cup")) && res.toLowerCase().includes("weather")
  }
];

console.log('================================================================');
console.log('       🧪 AI Weather Assistant - QA Test Suite (Groq gpt-oss-120b)');
console.log('================================================================\n');

let index = 0;
const results = [];

function executeTest() {
  if (index >= testCases.length) {
    printSummary();
    return;
  }

  const tc = testCases[index];
  const startTime = Date.now();

  let userContent = tc.prompt;
  if (tc.context) {
    userContent += `\n\n[SYSTEM / TOOL TELEMETRY: ${tc.context}]`;
  }

  const postData = JSON.stringify({
    model: "gpt-oss-120b",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent }
    ],
    temperature: 0.2,
    max_tokens: 400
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
      const duration = Date.now() - startTime;
      try {
        const json = JSON.parse(data);
        if (res.statusCode === 200) {
          const responseText = json.choices?.[0]?.message?.content?.trim() || '';
          const passed = tc.validate(responseText);
          results.push({ id: tc.id, name: tc.name, passed, duration, error: null });
          console.log(`[${tc.id}] ${tc.name.padEnd(35)}: ${passed ? '\x1b[32m✔ PASS\x1b[0m' : '\x1b[31m✖ FAIL\x1b[0m'} (${duration}ms)`);
        } else {
          results.push({ id: tc.id, name: tc.name, passed: false, duration, error: `HTTP ${res.statusCode}` });
          console.log(`[${tc.id}] ${tc.name.padEnd(35)}: \x1b[31m✖ HTTP ERROR ${res.statusCode}\x1b[0m`);
        }
      } catch (err) {
        results.push({ id: tc.id, name: tc.name, passed: false, duration, error: err.message });
        console.log(`[${tc.id}] ${tc.name.padEnd(35)}: \x1b[31m✖ PARSE ERROR\x1b[0m`);
      }
      index++;
      setTimeout(executeTest, 800);
    });
  });

  req.on('error', (err) => {
    const duration = Date.now() - startTime;
    results.push({ id: tc.id, name: tc.name, passed: false, duration, error: err.message });
    console.log(`[${tc.id}] ${tc.name.padEnd(35)}: \x1b[31m✖ NETWORK ERROR\x1b[0m`);
    index++;
    setTimeout(executeTest, 800);
  });

  req.write(postData);
  req.end();
}

function printSummary() {
  console.log('\n================================================================');
  console.log('                     QA TEST EXECUTION REPORT                   ');
  console.log('================================================================');
  
  let passedCount = 0;
  let totalLatency = 0;

  results.forEach(r => {
    if (r.passed) passedCount++;
    totalLatency += r.duration;
    console.log(`${r.id} | ${r.name.padEnd(35)} | ${r.passed ? 'PASS' : 'FAIL'} | ${r.duration}ms`);
  });

  const avgLatency = (totalLatency / results.length).toFixed(0);
  const successRate = ((passedCount / results.length) * 100).toFixed(1);

  console.log('----------------------------------------------------------------');
  console.log(`Total Tests:    ${results.length}`);
  console.log(`Passed:         ${passedCount}`);
  console.log(`Failed:         ${results.length - passedCount}`);
  console.log(`Success Rate:   \x1b[32m${successRate}%\x1b[0m`);
  console.log(`Avg Latency:    ${avgLatency}ms (Target: <2500ms)`);
  console.log('================================================================\n');
}

executeTest();
