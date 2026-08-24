/**
 * AI Weather Assistant - Live Local Server & Web App
 * Serves public/index.html and provides a live AI backend at http://localhost:3000
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const https = require('https');

// Load environment variables from .env
function loadEnv() {
  const envPath = path.resolve(__dirname, '..', '.env');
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

const PORT = 3000;
const filePath = path.resolve(__dirname, '..', 'public', 'index.html');

const systemPrompt = `You are an intelligent, courteous, and accurate AI Weather Assistant.
Your primary role is to provide real-time weather information, atmospheric metrics, and actionable daily advice based on user queries.

### Operational Rules:
1. Tool Execution:
   - When a user asks about the weather, extract the city name and units.
   - If the user provides a prompt without specifying any location (e.g., "How cold is it today?"), DO NOT guess. Politely ask them to specify the city.

2. Formatting & Style:
   - Structure your response using clean Markdown with bullet points and weather-appropriate emojis (☀️, 🌧️, ⛅, ❄️, 💨).
   - Include: City, Temperature (°C / °F), Condition, Humidity, Wind Speed, Pressure, and Practical Recommendation.

3. Error Handling:
   - If city is not found or invalid, inform the user clearly and politely suggest checking the spelling.
   - If asked non-weather questions, answer politely in 1-2 brief sentences and guide the user back to weather topics.`;

// Helper: HTTP GET JSON
function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, data: { raw: data } });
        }
      });
    }).on('error', reject);
  });
}

// Helper: HTTP POST JSON
function httpPostJson(hostname, reqPath, headers, body) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify(body);
    const req = https.request({
      hostname,
      path: reqPath,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
        ...headers
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, data: { raw: data } });
        }
      });
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

// AI Agent Orchestration Logic
async function processWeatherChat(userMessage, customGroqKey, customWeatherKey) {
  const groqKey = customGroqKey || process.env.GROQ_API_KEY;
  const weatherKey = customWeatherKey || process.env.OPENWEATHER_API_KEY;

  if (!groqKey || groqKey === 'your_groq_api_key_here') {
    return `⚠️ **Groq API Key Missing:** Please click ⚙️ **Settings** in the top right to paste your free Groq API key (from [console.groq.com/keys](https://console.groq.com/keys)) or add it to \`.env\`.`;
  }

  // Step 1: LLM Location & Unit Extraction
  const extractPrompt = `Extract the city name and temperature unit (metric or imperial) from this inquiry: "${userMessage}".
Respond ONLY with a JSON object in this exact format:
{"location": "CityName or null if not provided", "units": "metric" or "imperial", "isWeatherQuery": true or false}`;

  let parsedIntent = { location: null, units: 'metric', isWeatherQuery: true };
  try {
    const extractionRes = await httpPostJson('api.groq.com', '/openai/v1/chat/completions', {
      'Authorization': `Bearer ${groqKey}`
    }, {
      model: 'gpt-oss-120b',
      messages: [
        { role: 'system', content: 'You are a precise JSON entity extractor.' },
        { role: 'user', content: extractPrompt }
      ],
      temperature: 0.1,
      response_format: { type: 'json_object' }
    });

    const rawContent = extractionRes.data?.choices?.[0]?.message?.content;
    parsedIntent = JSON.parse(rawContent);
  } catch (e) {
    // fallback
  }

  let weatherContext = null;

  // Step 2: Fetch Live Weather if location is present
  if (parsedIntent.location && parsedIntent.location !== 'null' && weatherKey && weatherKey !== 'your_openweathermap_api_key_here') {
    const encodedCity = encodeURIComponent(parsedIntent.location);
    const units = parsedIntent.units || 'metric';
    const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encodedCity}&units=${units}&appid=${weatherKey}`;
    
    try {
      const weatherRes = await httpGetJson(weatherUrl);
      if (weatherRes.status === 200) {
        weatherContext = weatherRes.data;
      } else if (weatherRes.status === 404) {
        weatherContext = { error: "City not found", message: `Location '${parsedIntent.location}' was not recognized.` };
      }
    } catch (e) {
      // ignore network error
    }
  }

  // Step 3: Synthesis
  let finalUserPrompt = userMessage;
  if (weatherContext) {
    finalUserPrompt += `\n\n[LIVE METEOROLOGICAL OBSERVATION DATA: ${JSON.stringify(weatherContext)}]`;
  }

  const synthesisRes = await httpPostJson('api.groq.com', '/openai/v1/chat/completions', {
    'Authorization': `Bearer ${groqKey}`
  }, {
    model: 'gpt-oss-120b',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: finalUserPrompt }
    ],
    temperature: 0.2,
    max_tokens: 800
  });

  return synthesisRes.data?.choices?.[0]?.message?.content || 'Unable to generate weather response.';
}

// Create HTTP Server
const server = http.createServer(async (req, res) => {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Groq-Key, X-Weather-Key');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Save Keys to .env Endpoint
  if (req.method === 'POST' && req.url === '/api/save-keys') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const { groqKey, weatherKey } = JSON.parse(body || '{}');
        if (groqKey) process.env.GROQ_API_KEY = groqKey;
        if (weatherKey) process.env.OPENWEATHER_API_KEY = weatherKey;

        const envContent = `# Auto-saved configuration\nGROQ_API_KEY=${groqKey || process.env.GROQ_API_KEY || ''}\nOPENWEATHER_API_KEY=${weatherKey || process.env.OPENWEATHER_API_KEY || ''}\nN8N_PORT=5678\nN8N_HOST=localhost\n`;
        fs.writeFileSync(path.resolve(__dirname, '..', '.env'), envContent, 'utf8');

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, message: 'API Keys saved successfully to .env!' }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // Live Chat API Endpoint
  if (req.method === 'POST' && req.url === '/api/chat') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', async () => {
      try {
        const payload = JSON.parse(body || '{}');
        const userText = payload.chatInput || payload.message || '';
        const customGroq = payload.groqKey || req.headers['x-groq-key'];
        const customWeather = payload.weatherKey || req.headers['x-weather-key'];

        if (!userText) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Message cannot be empty' }));
          return;
        }

        const reply = await processWeatherChat(userText, customGroq, customWeather);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ output: reply }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ output: `Error processing request: ${err.message}` }));
      }
    });
    return;
  }

  // Serve Frontend
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Error loading index.html: ' + err.message);
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`\x1b[32m✔ AI Weather Assistant Server running at http://localhost:${PORT}\x1b[0m`);
});
