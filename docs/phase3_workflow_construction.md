# Phase 3: Workflow Canvas Construction & Node Topology

This document details the node configuration, sub-node bindings, and data exchange mechanisms implemented for the **AI-Powered Weather Assistant** workflow using **Groq**.

The ready-to-import workflow file is located at:
📁 [`workflows/weather_agent_workflow.json`](../workflows/weather_agent_workflow.json)

---

## 1. Visual Node Topology

```mermaid
graph LR
    ChatTrigger["⚡ When chat message received\n(@n8n/n8n-nodes-langchain.chatTrigger)"]
    AIAgent["🤖 AI Weather Agent\n(@n8n/n8n-nodes-langchain.agent)"]
    GroqModel["🧠 Groq Chat Model\n(@n8n/n8n-nodes-langchain.lmChatGroq)"]
    Memory["💾 Window Buffer Memory\n(@n8n/n8n-nodes-langchain.memoryBufferWindow)"]
    WeatherTool["🛠️ OpenWeatherMap Tool\n(@n8n/n8n-nodes-langchain.toolHttpRequest)"]

    ChatTrigger -->|main| AIAgent
    GroqModel -.->|ai_languageModel| AIAgent
    Memory -.->|ai_memory| AIAgent
    WeatherTool -.->|ai_tool| AIAgent
```

---

## 2. Node-by-Node Technical Breakdown

### 2.1 Trigger Node: `When chat message received`
- **Node Type:** `@n8n/n8n-nodes-langchain.chatTrigger` (v1.1)
- **Role:** Entry point for chat interactions from the n8n built-in chat UI or external embed widget.
- **Parameters:**
  - `Public Chat`: `true`
  - `Initial Message`: `"Hello! I'm your AI Weather Assistant. Ask me about the weather in any city around the world! 🌤️"`
  - `Placeholder`: `"e.g. What is the weather in Mumbai?"`
- **Output:** Passes `{ "chatInput": "<USER_TEXT>", "sessionId": "<SESSION_ID>" }` to the main branch.

---

### 2.2 Orchestrator Node: `AI Weather Agent`
- **Node Type:** `@n8n/n8n-nodes-langchain.agent` (v1.7)
- **Agent Type:** `Tools Agent`
- **Role:** Central reasoning brain managing intent interpretation, tool dispatch, memory state, and response generation.
- **Parameters:**
  - `Prompt (User Message)`: `={{ $json.chatInput }}`
  - `Max Iterations`: `5` (Safety limit against recursion)
  - `System Message`:
    ```text
    You are an intelligent, courteous, and accurate AI Weather Assistant.
    Your primary role is to provide real-time weather information, atmospheric metrics, and actionable daily advice based on user queries.

    ### Operational Rules:
    1. Tool Execution:
       - When a user asks about the weather, identify the target city/location and call the "get_current_weather" tool with "location" and "units" (default to 'metric' unless requested otherwise).
       - If the user provides a prompt without specifying any location (e.g., "How cold is it today?"), DO NOT guess. Politely ask them to specify the city before calling any tools.

    2. Formatting & Style:
       - Structure your response using clean Markdown with bullet points and weather-appropriate emojis (☀️, 🌧️, ⛅, ❄️, 💨).
       - Include:
         * City & Country
         * Current Temperature (°C / °F) and "Feels Like" Temperature
         * Weather Condition description
         * Humidity (%)
         * Wind Speed (m/s or km/h) and Atmospheric Pressure (hPa)
       - Always provide a helpful 💡 "Practical Recommendation" (e.g. clothing advice, rain/umbrella warning, UV protection).

    3. Error & Edge Case Handling:
       - If the tool returns a 404 or city not found error, inform the user clearly and politely suggest checking the spelling or providing a nearby major city.
       - If asked non-weather questions, answer politely in 1-2 brief sentences and guide the user back to weather topics.
    ```

---

### 2.3 Model Sub-Node: `Groq Chat Model`
- **Node Type:** `@n8n/n8n-nodes-langchain.lmChatGroq` (v1)
- **Role:** High-speed inference model driving tool-calling logic and response generation.
- **Connection Type:** Attached to the `Model (ai_languageModel)` input of `AI Weather Agent`.
- **Parameters:**
  - `Model`: `gpt-oss-120b` (or `llama-3.3-70b-versatile`)
  - `Temperature`: `0.2`
  - `Max Tokens`: `800`
- **Credentials:** Linked to `Groq account` (`groqApi`).

---

### 2.4 Memory Sub-Node: `Window Buffer Memory`
- **Node Type:** `@n8n/n8n-nodes-langchain.memoryBufferWindow` (v1.3)
- **Role:** Maintains conversational context across multi-turn interactions.
- **Connection Type:** Attached to the `Memory (ai_memory)` input of `AI Weather Agent`.
- **Parameters:**
  - `Session Key`: `={{ $json.sessionId }}`
  - `Context Window Length`: `5` interactions.

---

### 2.5 Tool Sub-Node: `OpenWeatherMap Tool`
- **Node Type:** `@n8n/n8n-nodes-langchain.toolHttpRequest` (v1.1)
- **Role:** Fetches real-time weather metrics from OpenWeatherMap REST API when invoked by the agent.
- **Connection Type:** Attached to the `Tool (ai_tool)` input of `AI Weather Agent`.
- **Parameters:**
  - **Tool Name:** `get_current_weather`
  - **Tool Description:** `Call this tool to fetch current live weather, temperature, humidity, wind, and conditions for a specific city.`
  - **HTTP Method:** `GET`
  - **URL:** `https://api.openweathermap.org/data/2.5/weather`
  - **Query Parameters:**
    - `q`: `={{ $fromAI('location', 'The city name, state code, or country (e.g. Mumbai, London, Tokyo)') }}`
    - `units`: `={{ $fromAI('units', 'Measurement units: metric for Celsius or imperial for Fahrenheit', 'string', 'metric') }}`
    - `appid`: `={{ $credentials?.openWeatherMapApi?.apiKey || $env.OPENWEATHER_API_KEY }}`
  - **Input JSON Schema:**
    ```json
    {
      "type": "object",
      "properties": {
        "location": {
          "type": "string",
          "description": "City name, state, or country (e.g. 'Mumbai', 'London,UK', 'New York,US')"
        },
        "units": {
          "type": "string",
          "enum": ["metric", "imperial"],
          "default": "metric",
          "description": "Temperature units: 'metric' for Celsius, 'imperial' for Fahrenheit"
        }
      },
      "required": ["location"]
    }
    ```
  - **Error Handling:** `Never Error: true` (Gracefully forwards 404/400 responses to the AI Agent for friendly recovery).

---

## 3. How to Import & Test in Local n8n

1. **Start n8n**:
   ```bash
   npm start
   ```
2. **Open the Canvas**:
   Go to `http://localhost:5678` in your browser.
3. **Import Workflow**:
   - In the top right of the canvas, click **`...` > Import from File**.
   - Select [`workflows/weather_agent_workflow.json`](../workflows/weather_agent_workflow.json).
4. **Connect Your Credentials**:
   - Double-click the **Groq Chat Model** node and select your **Groq Credential**.
   - In the **OpenWeatherMap Tool** node, ensure your API key or credential is set.
5. **Test in Chat**:
   - Click **Chat** at the bottom of the canvas.
   - Enter: *"What is the weather in Mumbai right now?"*
