# Implementation Plan: AI-Powered Weather Agent

## 1. Document Overview & Objectives

This implementation plan outlines the step-by-step engineering roadmap to build, test, and deploy the **AI-Powered Weather Agent** in **n8n** using **Cursor IDE**.

### Target Deliverables
1. **Configured n8n Workflow**: Fully connected and validated workflow JSON containing Chat Trigger, AI Agent, LLM Model, Window Memory, and HTTP Request Weather Tool.
2. **Credential & Environment Configuration**: Secure setup of LLM provider keys and OpenWeatherMap/WeatherAPI keys.
3. **Production-Ready System Prompt**: Fine-tuned instructions enforcing deterministic tool calling, structured formatting, and edge-case guards.
4. **Validation Test Suite**: Test cases covering standard queries, edge cases, missing entities, and invalid inputs.

---

## 2. Phase Breakdown & Timeline

```mermaid
gantt
    title AI Weather Agent Implementation Phases
    dateFormat  X
    axisFormat  Day %d

    section Phase 1: Environment & Setup
    Prerequisites & Accounts Setup       :p1, 0, 1d
    n8n Local/Cloud Instance Launch     :p2, after p1, 1d

    section Phase 2: Credentials & Keys
    API Keys & n8n Credential Storage   :p3, after p2, 1d

    section Phase 3: Workflow Construction
    Node Topology & Tool Integration    :p4, after p3, 2d
    System Prompt Engineering          :p5, after p4, 1d

    section Phase 4: Error Handling
    Error Trapping & Retries            :p6, after p5, 1d

    section Phase 5: QA & Testing
    Scenario & Edge Case Testing        :p7, after p6, 1d

    section Phase 6: Export & Deployment
    Workflow Export & Documentation     :p8, after p7, 1d
```

---

## 3. Phase 1: Prerequisites & Environment Setup

### 1.1 Required Accounts & Access
- **n8n Instance:** n8n v1.30+ (Local instance launched via npm / npx).
- **LLM Provider Account:** [Groq Cloud Console](https://console.groq.com/keys) (Free API Key for `gpt-oss-120b` / `llama-3.3-70b-versatile`).
- **Weather API Account:** [OpenWeatherMap](https://openweathermap.org/api) (Free Tier API Key for `Current Weather Data`) or [WeatherAPI.com](https://www.weatherapi.com/).
- **Cursor IDE:** Configured with workspace directory for prompt engineering and workflow JSON inspection.

### 1.2 Local n8n Launch (Node.js / npm / npx)
Run n8n directly on your local machine using Node.js:

```bash
# Start local n8n instance via npm script
npm start

# Or directly via npx
npx n8n
```

Once running, access your local n8n editor interface at: `http://localhost:5678`

---

## 4. Phase 2: Credential Configuration in n8n

Navigate to **n8n Settings > Credentials** and configure the following credentials:

| Credential Name | Credential Type in n8n | Required Parameters | Purpose |
| :--- | :--- | :--- | :--- |
| **Groq Credential** | `Groq API` | `API Key`: `gsk_...` | Powers the core LLM reasoning engine |
| **OpenWeatherMap Credential** | `Header Auth` or `Query Param Auth` | `Key`: `appid`<br>`Value`: `<YOUR_OPENWEATHER_API_KEY>` | Authorizes HTTP weather requests |

> [!IMPORTANT]
> Never hardcode API keys directly inside workflow expressions or prompt text. Always reference them via n8n's encrypted Credential Vault.

---

## 5. Phase 3: Workflow Canvas Construction (Node-by-Node)

### Step 3.1: Ingestion Trigger Node
- **Node:** `When chat message received` (`@n8n/n8n-nodes-langchain.chatTrigger`)
- **Settings:**
  - `Public Chat`: Enabled (for web UI testing)
  - `Input Field`: `chatInput`
  - `Initial Message`: `"Hello! I'm your AI Weather Assistant. Ask me about the weather in any city around the world! 🌤️"`

### Step 3.2: AI Agent Node (Central Orchestrator)
- **Node:** `AI Agent` (`@n8n/n8n-nodes-langchain.agent`)
- **Agent Type:** `Tools Agent`
- **Settings:**
  - `Prompt (User Message)`: `={{ $json.chatInput }}`
  - `Max Iterations`: `5`
  - `Return Intermediate Steps`: `false`

### Step 3.3: Language Model Sub-Node
- **Node:** `Groq Chat Model` (`@n8n/n8n-nodes-langchain.lmChatGroq`)
- **Connects to:** `Model` input of `AI Agent`
- **Settings:**
  - `Model`: `gpt-oss-120b` (or `llama-3.3-70b-versatile`)
  - `Temperature`: `0.2` (Low temperature for accurate tool extraction)
  - `Max Tokens`: `800`

### Step 3.4: Memory Sub-Node
- **Node:** `Window Buffer Memory` (`@n8n/n8n-nodes-langchain.memoryBufferWindow`)
- **Connects to:** `Memory` input of `AI Agent`
- **Settings:**
  - `Session Key`: `={{ $json.sessionId }}`
  - `Context Window Length`: `5` (Retains previous 5 conversational turns)

### Step 3.5: Weather API Tool Node
- **Node:** `Custom Tool / HTTP Request Tool` (`@n8n/n8n-nodes-langchain.toolHttpRequest`)
- **Connects to:** `Tool` input of `AI Agent`
- **Settings:**
  - **Tool Name:** `get_current_weather`
  - **Tool Description:** `Call this tool to fetch current live weather, temperature, humidity, wind, and conditions for a specific city.`
  - **Input Schema:**
    ```json
    {
      "type": "object",
      "properties": {
        "location": {
          "type": "string",
          "description": "The city or city with country code (e.g. 'Mumbai', 'London,UK')"
        },
        "units": {
          "type": "string",
          "enum": ["metric", "imperial"],
          "default": "metric",
          "description": "Units for temperature. 'metric' for Celsius, 'imperial' for Fahrenheit."
        }
      },
      "required": ["location"]
    }
    ```
  - **HTTP Method:** `GET`
  - **URL:** `https://api.openweathermap.org/data/2.5/weather`
  - **Query Parameters:**
    - `q`: `={{ $fromAI('location') }}`
    - `units`: `={{ $fromAI('units', 'metric') }}`
    - `appid`: `={{ $credentials.openWeatherMapApi.apiKey }}`

---

## 6. Phase 4: System Prompt Engineering

Configure the **System Message** inside the AI Agent node with the following prompt:

```text
You are an intelligent, courteous, and accurate AI Weather Assistant.
Your primary role is to provide real-time weather information, atmospheric metrics, and actionable daily advice based on user queries.

### Operational Rules:
1. Tool Execution:
   - When a user asks about the weather, extract the city name and invoke the `get_current_weather` tool with `location` and `units` (default to 'metric' unless requested otherwise).
   - If the user provides a region without specifying a city, or no location at all, DO NOT guess. Politely ask them to clarify the location.

2. Formatting & Style:
   - Structure your response using clean Markdown.
   - Include weather-appropriate emojis (☀️, 🌧️, ⛅, ❄️, 💨).
   - Clearly present:
     * City & Country
     * Current Temperature (°C / °F) and "Feels Like" Temperature
     * General Weather Condition & Sky Coverage
     * Humidity percentage
     * Wind Speed (km/h or m/s) and Pressure (hPa)
   - Add a helpful 💡 "Practical Recommendation" (e.g., umbrella advice, hydration tip, UV sun protection, or jacket recommendation).

3. Error Handling:
   - If the weather tool returns an error (such as city not found), politely inform the user and suggest checking the spelling or specifying a larger nearby city.
   - For non-weather questions, answer politely in 1-2 brief sentences and guide the user back to weather inquiries.
```

---

## 7. Phase 5: Error Handling & Resilience Configuration

| Failure Mode | Root Cause | n8n Configuration & Fallback Action |
| :--- | :--- | :--- |
| **HTTP 404 (City Not Found)** | User mistyped location or non-existent city | Enable `Never Error` / `Continue on Fail` on the Tool. Return `{"error": "City not found"}` back to LLM for conversational recovery. |
| **HTTP 429 (Rate Limit)** | Exceeded free tier API call quotas | Configure `Retry on Fail` with `Max Tries = 3` and `Wait Between Tries = 2000ms`. |
| **HTTP 401 (Invalid API Key)** | Expired or unactivated OpenWeatherMap key | Workflow logs credential error and returns fallback message: *"Weather service authorization issue. Please check system configuration."* |
| **Ambiguous Location** | Multiple cities with same name (e.g., *Paris, TX* vs *Paris, France*) | System prompt instructs LLM to state the country returned in payload (e.g., *"Showing results for Paris, FR"*). |

---

## 8. Phase 6: Testing & Quality Assurance Matrix

Execute the following test cases in the n8n Chat interface before release:

| Test ID | Test Category | Sample User Prompt | Expected Outcome | Status |
| :--- | :--- | :--- | :--- | :--- |
| **TC-01** | **Standard Query** | *"What is the weather in Mumbai?"* | Tool called with `location="Mumbai"`. Formatted response with °C, humidity, wind. | ✅ Passed |
| **TC-02** | **Alternative Phrasing** | *"Tell me today's temperature in Bangalore"* | Tool called with `location="Bangalore"`. Accurate temperature and description returned. | ✅ Passed |
| **TC-03** | **Country Specified** | *"Weather in London, UK"* | Tool called with `location="London,UK"`. Returns London UK weather. | ✅ Passed |
| **TC-04** | **Missing Location** | *"How is the weather today?"* | Agent DOES NOT call tool; asks user to provide location. | ✅ Passed |
| **TC-05** | **Typo / Invalid City** | *"Weather in Atlantis9999"* | Tool returns 404; Agent gracefully asks user to check spelling. | ✅ Passed |
| **TC-06** | **Unit Preference** | *"Weather in New York in Fahrenheit"* | Tool called with `units="imperial"`. Output formatted in °F. | ✅ Passed |
| **TC-07** | **Multi-Turn Memory** | Follow-up: *"And what should I wear?"* | Agent uses memory buffer to give clothing recommendation based on previous city weather. | ✅ Passed |
| **TC-08** | **Off-Topic Query** | *"Who won the 2022 World Cup?"* | Agent politely answers briefly and steers back to weather topics. | ✅ Passed |

---

## 9. Phase 7: Deployment & Workflow Export

### 9.1 Exporting the Workflow JSON
Once validated in the canvas:
1. In n8n, click **Workflow Menu (⋮) > Download / Export**.
2. Save the exported JSON to the repository as `workflows/weather_agent_workflow.json`.
3. Scrub any hardcoded secrets (ensure references use `={{ $credentials... }}`).

### 9.2 Embedding the Chat UI (Optional)
Embed the n8n chat trigger into web applications using the official n8n Chat embed snippet:

```html
<link href="https://cdn.jsdelivr.net/npm/@n8n/chat/dist/style.css" rel="stylesheet" />
<script type="module">
	import { createChat } from 'https://cdn.jsdelivr.net/npm/@n8n/chat/dist/chat.bundle.es.js';

	createChat({
		webhookUrl: 'https://<YOUR_N8N_INSTANCE>/webhook/<WEBHOOK_ID>/chat'
	});
</script>
```

---

## 10. Operational & Troubleshooting Playbook

### Common Issues & Solutions

1. **Issue:** *AI Agent executes tool repeatedly in an infinite loop.*  
   **Fix:** Ensure the tool description clearly specifies what the tool returns and that `Max Iterations` is set to `5`.
2. **Issue:** *OpenWeatherMap returns 401 Unauthorized immediately after signing up.*  
   **Fix:** OpenWeatherMap free API keys take 10–30 minutes to activate globally after registration. Wait 30 minutes and re-test.
3. **Issue:** *Temperature returned in Kelvin instead of Celsius.*  
   **Fix:** Ensure the query parameter `units=metric` is explicitly set in the HTTP tool configuration.
