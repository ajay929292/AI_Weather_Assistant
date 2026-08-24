# 🌦️ AI-Powered Weather Assistant (n8n + AI Agent)

An intelligent conversational weather assistant built on **local n8n** using **LangChain AI Agent** nodes, **Tool Calling**, and **OpenWeatherMap API**, developed with the assistance of **Cursor IDE**.

---

## 📌 Project Overview

This project implements a centralized AI Agent workflow in n8n capable of:
1. Understanding natural-language weather inquiries (e.g., *"What's the weather in Mumbai?"*).
2. Extracting location entities dynamically without rigid syntax.
3. Executing external REST API tool calls to retrieve real-time meteorological telemetry.
4. Synthesizing structured JSON metrics into friendly, emoji-rich summaries with practical lifestyle advice (clothing recommendations, rain warnings, UV tips).
5. Gracefully handling edge cases (invalid locations, missing parameters, API timeouts).

---

## 📂 Project Structure

```text
04_Weather_Assistant/
├── .env.example                  # Template for API keys & configuration
├── .gitignore                    # Excludes sensitive secrets and local cache
├── package.json                  # NPM scripts for running local n8n & test scripts
├── README.md                     # Main documentation & getting started guide
├── docs/                         # Project design and technical documentation
│   ├── problemstatement.txt     # Original problem statement
│   ├── problemstatement.md      # Detailed problem definition & requirements
│   ├── architecture.md          # End-to-end architecture & node topology
│   └── implementationplan.md    # Phase-by-phase implementation roadmap
├── scripts/                      # Helper & validation scripts
│   └── test_weather_api.js      # CLI tool to verify OpenWeatherMap API connectivity
└── workflows/                    # n8n workflow export definitions
    └── README.md                # Workflow import/export instructions
```

---

## 🚀 Quick Start (Local n8n Setup)

### 1. Configure Environment Variables
Copy the template configuration file:
```bash
copy .env.example .env
```
Open `.env` and fill in your API credentials:
- `GROQ_API_KEY`: Your Groq API key from [Groq Cloud Console](https://console.groq.com/keys).
- `OPENWEATHER_API_KEY`: Your OpenWeatherMap API key from [openweathermap.org](https://openweathermap.org/api).

### 2. Pre-flight API Validation
Test your OpenWeatherMap API key before launching n8n:
```bash
npm run test:weather <YOUR_OPENWEATHER_KEY> "Mumbai"
```
or
```bash
node scripts/test_weather_api.js <YOUR_OPENWEATHER_KEY> "Mumbai"
```

### 3. Launch Local n8n Instance
Start n8n directly on your local machine using npm:
```bash
npm start
```
or via npx directly:
```bash
npx n8n
```

Once running, access your local n8n canvas at: **`http://localhost:5678`**

---

## 📖 Documentation Quick Links

- [Problem Statement](docs/problemstatement.md): Functional/non-functional requirements & success metrics.
- [Architecture Design](docs/architecture.md): Sequence diagrams, ReAct agent loop, node topology, and security.
- [Implementation Plan](docs/implementationplan.md): Step-by-step roadmap from credentials setup to deployment.

---

## 🧪 Testing Scenarios

| Prompt | Expected Behavior |
| :--- | :--- |
| *"What is the weather in Mumbai?"* | Tool called (`location: Mumbai`), returns °C, humidity, wind, practical tips |
| *"How's the weather today?"* | Agent asks user to specify a city (no premature tool call) |
| *"Weather in Atlantis999"* | Returns 404 gracefully; suggests checking spelling |
| *"Weather in London in Fahrenheit"* | Tool called with `units: imperial`, returns °F |
