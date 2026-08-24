# Architecture Design: AI-Powered Weather Agent

## 1. System Overview

The **AI-Powered Weather Agent** is a cloud-native, conversational automation system built using **n8n**'s Advanced AI (LangChain) framework. The system acts as an intelligent intermediary between end users submitting unstructured natural-language queries and structured external meteorological REST APIs (such as OpenWeatherMap, WeatherAPI, or Open-Meteo).

The core engine relies on the **ReAct (Reason + Act)** and **Tool Calling / Function Calling** paradigms, allowing the Language Model (LLM) to dynamically evaluate user prompts, determine the necessity of external data retrieval, formulate structured API queries, interpret JSON payloads, and return synthesized, human-readable advice.

---

## 2. High-Level Architecture

```mermaid
graph TB
    subgraph Client_Layer ["Client & Ingestion Layer"]
        User["👤 End User"]
        ChatUI["💬 n8n Chat Interface / Embedded Widget"]
        Webhook["🌐 External Webhook / API Client"]
    end

    subgraph n8n_Core ["n8n Workflow Automation Engine"]
        TriggerNode["⚡ Chat Trigger Node / Webhook Trigger"]
        
        subgraph Agent_Cluster ["LangChain AI Agent Subsystem"]
            AIAgent["🤖 AI Agent Node (Tools Agent / ReAct Engine)"]
            LLM["🧠 Chat Model Sub-Node\n(Groq gpt-oss-120b)"]
            Memory["💾 Window Buffer Memory\n(Optional Conversation History)"]
            SysPrompt["📋 System Prompt & Guardrails"]
        end

        subgraph Tool_Cluster ["Tool & Function Calling Layer"]
            WeatherTool["🛠️ Weather API Tool (HTTP Request / Custom Tool)"]
            SchemaDef["📐 Tool Schema Definition (JSON Schema)"]
        end
    end

    subgraph External_Services ["External Meteorological Services"]
        WeatherAPI["🌤️ OpenWeatherMap / WeatherAPI / Open-Meteo API"]
    end

    User -->|Queries| ChatUI
    Webhook -->|HTTP POST| TriggerNode
    ChatUI --> TriggerNode
    TriggerNode --> AIAgent
    
    AIAgent <--> LLM
    AIAgent <--> Memory
    AIAgent <--> SysPrompt
    
    AIAgent -->|Executes Function| WeatherTool
    WeatherTool -.-> SchemaDef
    WeatherTool -->|REST API Request GET| WeatherAPI
    WeatherAPI -->|Telemetry JSON Payload| WeatherTool
    WeatherTool -->|Raw Observation Data| AIAgent
    
    AIAgent -->|Synthesized Natural Language| TriggerNode
    TriggerNode --> ChatUI
    ChatUI --> User
```

---

## 3. Workflow Sequence Diagram

The interaction lifecycle follows a ReAct execution loop:

```mermaid
sequenceDiagram
    autonumber
    actor User as User / Client
    participant CT as n8n Chat Trigger
    participant Agent as n8n AI Agent Node
    participant LLM as Language Model (LLM)
    participant Tool as Weather API Tool
    participant API as External Weather API

    User->>CT: "What is the weather like in Mumbai?"
    CT->>Agent: Forward user query & execution context
    Agent->>LLM: Prompt + System Instructions + Tool Definitions
    
    Note over LLM: Reasoning: Intent is weather lookup.<br/>Location identified: "Mumbai".<br/>Decides to call tool: get_current_weather
    
    LLM-->>Agent: Tool Call Request: get_current_weather(location="Mumbai", units="metric")
    Agent->>Tool: Execute get_current_weather({ location: "Mumbai" })
    Tool->>API: HTTP GET /weather?q=Mumbai&units=metric&appid=***
    API-->>Tool: HTTP 200 OK (JSON Data: temp, humidity, wind, description)
    Tool-->>Agent: Raw Observation: {"temp": 31.2, "humidity": 68, "weather": "scattered clouds"}
    
    Agent->>LLM: Observation Data + Prompt
    Note over LLM: Synthesis: Transform raw metrics<br/>into natural language with insights
    LLM-->>Agent: Final Answer: "Currently in Mumbai, it is 31°C with scattered clouds..."
    
    Agent-->>CT: Formatted Markdown Response
    CT-->>User: Display conversational response
```

---

## 4. Detailed Component Specifications

### 4.1 Ingestion & Trigger Layer

- **Node Type:** `@n8n/n8n-nodes-langchain.chatTrigger` or `n8n-nodes-base.webhook`
- **Functionality:**
  - Ingests inbound chat messages, user IDs, and session keys.
  - Serves as the interactive testbed inside the n8n canvas and exposes a hosted chat endpoint / embedded widget.
  - Supports streaming or atomic response resolution.

### 4.2 AI Agent Orchestration Node

- **Node Type:** `@n8n/n8n-nodes-langchain.agent`
- **Agent Type:** `Tools Agent` (Function Calling Agent)
- **Role:** Central orchestrator managing the conversation state, delegating tasks to tools, and enforcing constraints.
- **Configured Parameters:**
  - **Max Iterations:** `5` (prevents infinite tool loops).
  - **Return Intermediate Steps:** Disabled in production, enabled during debugging.

#### System Prompt Specification
```text
You are a friendly, accurate, and helpful Weather Assistant.
Your job is to provide real-time weather information and practical suggestions based on user queries.

Guidelines:
1. When a user asks for the weather, identify the target city/location and call the "get_current_weather" tool.
2. If the user does not specify a location, politely ask them to provide one before calling any tools.
3. If the tool returns an error or location not found, inform the user clearly and suggest checking the spelling.
4. Format the final output clearly with emojis, bullet points, temperatures in Celsius (and Fahrenheit if requested), humidity, wind speed, and practical advice (e.g., umbrella, clothing recommendations).
5. Only answer weather-related questions; politely deflect unrelated topics.
```

### 4.3 Language Model (LLM) Integration

- **Node Type:** `@n8n/n8n-nodes-langchain.lmChatGroq` (Groq Chat Model)
- **Recommended Model:** `gpt-oss-120b` (or `llama-3.3-70b-versatile`) for ultra-fast response times, generous free tier limits, and native function calling.
- **Hyperparameters:**
  - `Temperature`: `0.2` (Low temperature ensures accurate function parameter extraction without hallucinations).
  - `Top P`: `0.9`

### 4.4 Tool Execution Layer (Weather API Tool)

- **Node Type:** `@n8n/n8n-nodes-langchain.toolHttpRequest` or `@n8n/n8n-nodes-langchain.toolCustom`
- **Tool Name:** `get_current_weather`
- **Tool Description:** `Retrieves current live weather information including temperature, humidity, wind speed, and conditions for a given city or location.`
- **Input Argument Schema (JSON Schema):**
```json
{
  "type": "object",
  "properties": {
    "location": {
      "type": "string",
      "description": "The city name, state code, or country name (e.g. 'Mumbai', 'London,UK', 'New York,US')"
    },
    "units": {
      "type": "string",
      "enum": ["metric", "imperial", "standard"],
      "default": "metric",
      "description": "Units of measurement. metric = Celsius, imperial = Fahrenheit"
    }
  },
  "required": ["location"]
}
```
- **HTTP Request Config:**
  - **Method:** `GET`
  - **URL Endpoint:** `https://api.openweathermap.org/data/2.5/weather`
  - **Query Parameters:**
    - `q`: `={{ $fromAI('location') }}`
    - `units`: `={{ $fromAI('units', 'metric') }}`
    - `appid`: `={{ $credentials.openWeatherMapApi.apiKey }}`

### 4.5 Memory Sub-Node (State Management)

- **Node Type:** `@n8n/n8n-nodes-langchain.memoryBufferWindow`
- **Configuration:**
  - `Context Window Length`: `4 - 6` interactions (maintains conversation context for follow-up questions such as *"What about tomorrow?"* or *"And what about London?"*).
  - `Session Key`: Bound to user session identifier (`={{ $json.sessionId }}`).

---

## 5. Data Flow & Payload Transformations

### Inbound User Request
```json
{
  "chatInput": "Tell me today's weather in Bangalore",
  "sessionId": "sess_user_98741"
}
```

### Agent -> Tool Function Invocation
```json
{
  "tool": "get_current_weather",
  "arguments": {
    "location": "Bangalore",
    "units": "metric"
  }
}
```

### External API Response (OpenWeatherMap Sample Payload)
```json
{
  "coord": { "lon": 77.5946, "lat": 12.9716 },
  "weather": [
    { "id": 801, "main": "Clouds", "description": "few clouds", "icon": "02d" }
  ],
  "main": {
    "temp": 28.4,
    "feels_like": 29.8,
    "temp_min": 26.0,
    "temp_max": 30.0,
    "pressure": 1014,
    "humidity": 55
  },
  "wind": { "speed": 4.12, "deg": 240 },
  "name": "Bengaluru"
}
```

### Final Synthesized Markdown Output
```markdown
🌤️ **Current Weather in Bengaluru (Bangalore)**

- **Condition:** Few Clouds
- **Temperature:** 28.4°C *(Feels like 29.8°C)*
- **Humidity:** 55%
- **Wind:** 4.1 m/s (240° WSW)
- **Pressure:** 1014 hPa

💡 **Tip:** Great weather for outdoor activities! UV levels are moderate, so sunglasses are recommended if you are stepping out.
```

---

## 6. Resilience, Error Handling & Fallback Architecture

```mermaid
flowchart TD
    Req[Tool Call Request] --> Exec{Execute HTTP Request}
    
    Exec -->|200 OK| Parse[Parse JSON Payload]
    Parse --> Success[Return Telemetry to LLM Agent]
    
    Exec -->|404 Not Found| E404[Location Not Recognized]
    E404 --> Fallback404["Inform user: 'Location not found, please check spelling'"]
    
    Exec -->|401 Unauthorized| E401[Invalid API Key]
    E401 --> AdminAlert[Log Credential Error & Fallback Generic Message]
    
    Exec -->|429 Rate Limit| E429[Rate Limit Exceeded]
    E429 --> Retry[n8n Retry on Fail: Exponential Backoff (3 attempts)]
    
    Exec -->|Timeout / 5xx| E5xx[Service Unavailable]
    E5xx --> Fallback5xx["Inform user: 'Weather service temporarily unreachable'"]
```

1. **404 Handling:** When the user enters an invalid city name, the tool catches the 404 response and returns a structured message: `{"error": "Location not found"}`. The LLM interprets this and prompts the user for clarification without crashing.
2. **Automatic Retries:** The HTTP Request Tool is configured with **Retry on Fail** (up to 3 retries with exponential backoff) for transient network glitches.
3. **Guardrails & Content Filtering:** The system prompt restricts the AI Agent to meteorological domains, rejecting non-weather or prompt-injection attempts.

---

## 7. Security & Credential Management

- **Zero Hardcoded Secrets:** All API keys (Groq API key, OpenWeatherMap AppID) are securely stored in the **n8n Credential Store** encrypted using AES-256 (`N8N_ENCRYPTION_KEY`).
- **Access Control:** n8n endpoints are protected via API Key authentication or scoped Webhook secrets.
- **Data Minimization:** No sensitive personally identifiable information (PII) is stored or logged.

---

## 8. Deployment & Execution Environment

| Component | Specification | Details |
| :--- | :--- | :--- |
| **Host Environment** | Docker / Docker Compose / n8n Cloud | Node.js 18+ / 20+ runtime |
| **Workflow Format** | n8n JSON Export (`.json`) | Version-controllable in Git |
| **Database** | SQLite (Default / Lightweight) or PostgreSQL | Manages workflow execution history |
| **Network Egress** | HTTPS Port 443 | Outbound access to LLM & Weather API endpoints |

---

## 9. Future Architectural Extensions

1. **Multi-Day Forecast Tool:** Add an auxiliary tool `get_forecast_5day` to handle queries like *"Will it rain this weekend?"*
2. **Geo-Location Reverse Lookup:** Integrate IP-based or device GPS coordinate reverse-geocoding.
3. **Multi-Channel Distribution:** Attach n8n output connectors to Telegram, Slack, WhatsApp Business API, and Discord.
4. **Severe Weather Proactive Alerts:** Scheduled cron workflow that polls active user locations and triggers push notifications upon adverse weather warnings.
