# Phase 5: Error Handling & Resilience Architecture

This document details the multi-layered fault-tolerance, error trapping, retry policies, and conversational recovery mechanisms implemented in the **AI-Powered Weather Assistant**.

---

## 1. Resilience Philosophy & Architectural Layers

The system implements a **Defense-in-Depth** approach to prevent crashes, unhandled rejections, or raw stack traces from reaching the end user:

```mermaid
flowchart TD
    UserQuery[User Query Ingestion] --> Parse[LLM Entity & Intent Parsing]
    
    subgraph Layer1 [Layer 1: Cognitive Guardrails]
        Parse -->|No Location Detected| AskLocation[Politely prompt user for city]
        Parse -->|Valid Location| DispatchTool[Dispatch Tool Call]
    end
    
    subgraph Layer2 [Layer 2: Transport & Retry Policy]
        DispatchTool --> HTTPReq[HTTP Request to OpenWeatherMap]
        HTTPReq -->|Network Glitch / 429| RetryLogic{Retry Policy\nMax: 3 Tries\nBackoff: 2000ms}
        RetryLogic -->|Success on Retry| TelemetrySuccess[Extract Telemetry]
        RetryLogic -->|Exhausted| PassErrorJSON[Pass Error JSON to Agent]
    end
    
    subgraph Layer3 [Layer 3: Node-Level Trapping]
        HTTPReq -->|404 / 401 / 5xx| Trapped[neverError: true\nonError: continueRegularOutput]
        Trapped --> PassErrorJSON
    end
    
    subgraph Layer4 [Layer 4: Conversational Recovery]
        PassErrorJSON --> AgentRecovery[Agent synthesizes user-friendly explanation]
    end
    
    TelemetrySuccess --> FinalOutput[Render Rich Weather Report]
    AgentRecovery --> FinalOutput
    AskLocation --> FinalOutput
```

---

## 2. Comprehensive Failure Modes & Recovery Matrix

| Scenario / Error | Root Cause | Node-Level Action | AI Agent Recovery Response |
| :--- | :--- | :--- | :--- |
| **HTTP 404 (City Not Found)** | User entered typo (e.g., *"Atlantis999"*) or unsupported village name | Tool catches 404 and forwards `{ "cod": "404", "message": "city not found" }` | *"🔍 I couldn't find weather data for '[City]'. Please check the spelling or try searching with a nearby major city."* |
| **Missing Location Entity** | User sent query without location (*"Is it raining today?"*) | LLM intercepts query before tool dispatch | *"I'd be glad to check that for you! 🌍 Which city or region are you asking about?"* |
| **HTTP 429 (Rate Limit)** | Free tier API quota exceeded (calls/minute) | n8n triggers `retryOnFail` with 2000ms exponential backoff (up to 3 tries) | If retries fail: *"The weather service is currently experiencing high demand. Please try again in a few moments."* |
| **HTTP 401 (Invalid Key)** | Expired, typoed, or unactivated OpenWeatherMap API key | Tool traps 401 response and forwards error payload | *"Weather service authorization error. Please ensure your OpenWeatherMap API key is activated."* |
| **HTTP 5xx / Network Timeout** | OpenWeatherMap servers down or local network offline | Node traps network error without terminating workflow | *"Weather service is temporarily unreachable. Please check your internet connection or try again shortly."* |
| **Ambiguous City Name** | Multiple cities share same name (e.g., *Springfield*, *London*) | Tool returns best global match (with country code `sys.country`) | Response explicitly mentions country/state: *"Showing weather for **London, GB**... If you meant London, Canada, please specify 'London, Ontario'."* |
| **Non-Weather Inquiries** | User asks off-topic questions (*"Write Python code"*) | System prompt bounds agent scope | Answers politely in 1 sentence and redirects: *"I specialize in weather information. Let me know if you need a forecast for any city!"* |

---

## 3. n8n Node-Level Resilience Configuration

Inside [`workflows/weather_agent_workflow.json`](../workflows/weather_agent_workflow.json), the **OpenWeatherMap Tool** node is configured with the following resilience parameters:

```json
{
  "parameters": {
    "options": {
      "neverError": true
    },
    "onError": "continueRegularOutput",
    "retryOnFail": true,
    "maxTries": 3,
    "waitBetweenTries": 2000
  }
}
```

### Why this matters:
- **`neverError: true`**: Treats HTTP error response codes (4xx and 5xx) as valid JSON responses instead of fatal node failures.
- **`onError: continueRegularOutput`**: Ensures the workflow execution graph continues cleanly into the AI Agent.
- **`retryOnFail: true`**: Automatically mitigates transient network drops and sporadic rate limits.

---

## 4. Edge-Case Simulation & Testing

Run the automated edge-case test suite to verify error recovery:
```bash
npm run test:errors
```
This tests:
1. Missing location query
2. Non-existent city typo (404 simulation)
3. Unit toggle inquiry
4. Off-topic query handling
