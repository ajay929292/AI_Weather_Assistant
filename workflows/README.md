# n8n Workflows Directory

This directory stores exported workflow JSON files for the **AI-Powered Weather Agent**.

### Files:
- `weather_agent_workflow.json`: Exported n8n workflow definition containing the Chat Trigger, AI Agent, LLM Model, Memory Buffer, and Weather API Tool.

### How to Import into n8n:
1. Open your n8n workspace at `http://localhost:5678` (or your n8n Cloud URL).
2. Click on **Workflows** in the left sidebar.
3. Click the **`...`** (More options) menu in the top right > **Import from File**.
4. Select the `weather_agent_workflow.json` file.
5. Connect your **Groq Credential** (API Key from Groq Console) and **OpenWeatherMap Credential**.
6. Activate and test using the Chat panel.
