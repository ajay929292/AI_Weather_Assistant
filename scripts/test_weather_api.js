/**
 * AI Weather Assistant - Pre-flight Weather API Validator
 * 
 * Usage:
 *   node scripts/test_weather_api.js <API_KEY> [CITY]
 * 
 * Example:
 *   node scripts/test_weather_api.js your_api_key_here "Mumbai"
 */

const https = require('https');

const apiKey = process.argv[2] || process.env.OPENWEATHER_API_KEY;
const city = process.argv[3] || 'Mumbai';

if (!apiKey || apiKey === 'your_openweathermap_api_key_here') {
  console.error('\x1b[31m[ERROR] Please provide a valid OpenWeatherMap API Key.\x1b[0m');
  console.log('Usage: node scripts/test_weather_api.js <YOUR_API_KEY> [CITY]');
  process.exit(1);
}

console.log(`\x1b[36m[TEST] Fetching weather data for: "${city}"...\x1b[0m`);

const encodedCity = encodeURIComponent(city);
const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodedCity}&units=metric&appid=${apiKey}`;

https.get(url, (res) => {
  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    try {
      const json = JSON.parse(data);
      if (res.statusCode === 200) {
        console.log('\x1b[32m[SUCCESS] OpenWeatherMap API connection verified!\x1b[0m\n');
        console.log('--- Sample Weather Telemetry ---');
        console.log(`City:         ${json.name}, ${json.sys?.country}`);
        console.log(`Condition:    ${json.weather?.[0]?.main} (${json.weather?.[0]?.description})`);
        console.log(`Temperature:  ${json.main?.temp}°C (Feels like: ${json.main?.feels_like}°C)`);
        console.log(`Humidity:     ${json.main?.humidity}%`);
        console.log(`Wind Speed:   ${json.wind?.speed} m/s`);
        console.log(`Pressure:     ${json.main?.pressure} hPa`);
        console.log('--------------------------------\n');
        console.log('\x1b[32m✔ Your API Key is active and ready for n8n workflow integration.\x1b[0m');
      } else if (res.statusCode === 401) {
        console.error('\x1b[31m[401 UNAUTHORIZED] Invalid API Key or newly created key is still propagating (can take 10-30 mins).\x1b[0m');
        console.error(`Message: ${json.message}`);
      } else if (res.statusCode === 404) {
        console.error(`\x1b[33m[404 NOT FOUND] City "${city}" was not found by OpenWeatherMap.\x1b[0m`);
      } else {
        console.error(`\x1b[31m[API ERROR ${res.statusCode}] ${json.message || 'Unknown error'}\x1b[0m`);
      }
    } catch (err) {
      console.error('\x1b[31m[ERROR] Failed to parse API response JSON:\x1b[0m', err.message);
    }
  });
}).on('error', (err) => {
  console.error('\x1b[31m[NETWORK ERROR] Could not connect to OpenWeatherMap:\x1b[0m', err.message);
});
