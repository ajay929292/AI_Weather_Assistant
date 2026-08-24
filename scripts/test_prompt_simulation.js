/**
 * AI Weather Assistant - Phase 4 System Prompt Simulator
 * Evaluates the full system prompt, entity extraction, and markdown synthesis against Groq.
 * 
 * Usage:
 *   node scripts/test_prompt_simulation.js [USER_PROMPT] [GROQ_KEY]
 * 
 * Example:
 *   node scripts/test_prompt_simulation.js "What is the weather in Paris?"
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

// Load .env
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

const userPrompt = process.argv[2] || "What is the weather in Mumbai?";
const groqKey = process.argv[3] || process.env.GROQ_API_KEY;

if (!groqKey || groqKey === 'your_groq_api_key_here') {
  console.error('\x1b[31m[ERROR] Please provide a valid Groq API Key via .env or argument.\x1b[0m');
  console.log('Usage: node scripts/test_prompt_simulation.js "<USER_PROMPT>" [GROQ_KEY]');
  process.exit(1);
}

const systemPrompt = `You are an intelligent, courteous, and accurate AI Weather Assistant.
Your primary role is to provide real-time weather information, atmospheric metrics, and actionable daily advice based on user queries.

### Operational Rules:
1. Tool Execution:
   - When a user asks about the weather, identify the target city/location and units.
   - If the user provides a prompt without specifying any location (e.g., "How cold is it today?"), DO NOT guess. Politely ask them to specify the city.

2. Formatting & Style:
   - Structure your response using clean Markdown with bullet points and weather-appropriate emojis (☀️, 🌧️, ⛅, ❄️, 💨).
   - Include:
     * City & Country
     * Current Temperature (°C / °F) and "Feels Like" Temperature
     * Weather Condition description
     * Humidity (%)
     * Wind Speed (m/s or km/h) and Atmospheric Pressure (hPa)
   - Always provide a helpful 💡 "Practical Recommendation" (e.g., clothing advice, rain/umbrella warning, UV protection).

3. Error & Edge Case Handling:
   - If city is not found or invalid, inform the user clearly and politely suggest checking the spelling.
   - If asked non-weather questions, answer politely in 1-2 brief sentences and guide the user back to weather topics.`;

console.log('====================================================');
console.log('    🧪 System Prompt Simulation (Groq gpt-oss-120b)');
console.log('====================================================');
console.log(`\x1b[36mUser Query:\x1b[0m "${userPrompt}"\n`);

// Mock telemetry to test synthesis prompt formatting
const mockWeatherTelemetry = {
  city: "Mumbai, IN",
  condition: "Haze / Sunny",
  temp: "32°C",
  feels_like: "37°C",
  humidity: "65%",
  wind: "4.2 m/s",
  pressure: "1012 hPa"
};

const postData = JSON.stringify({
  model: "gpt-oss-120b",
  messages: [
    { role: "system", content: systemPrompt },
    { 
      role: "user", 
      content: `${userPrompt}\n\n[SYSTEM CONTEXT: If a location was extracted, here is the live telemetry: ${JSON.stringify(mockWeatherTelemetry)}]` 
    }
  ],
  temperature: 0.2,
  max_tokens: 800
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
      if (res.statusCode === 200) {
        const responseText = json.choices?.[0]?.message?.content;
        console.log('\x1b[32m--- AI Weather Assistant Output ---\x1b[0m\n');
        console.log(responseText);
        console.log('\n\x1b[32m====================================================\x1b[0m');
        console.log('✔ Prompt executed successfully with Groq gpt-oss-120b!');
      } else {
        console.error(`\x1b[31m[ERROR ${res.statusCode}] ${json.error?.message || 'Inference error'}\x1b[0m`);
      }
    } catch (err) {
      console.error('\x1b[31m[ERROR] Failed to parse response JSON:\x1b[0m', err.message);
    }
  });
});

req.on('error', (err) => {
  console.error('\x1b[31m[NETWORK ERROR]\x1b[0m', err.message);
});

req.write(postData);
req.end();
