# Phase 7: Deployment & Operations Guide

This guide covers deployment options, daemonization, webhook activation, and frontend integration for the **AI-Powered Weather Assistant** workflow.

---

## 1. Local Production Deployment

### 1.1 Running as a Standard Process
```bash
npm start
```
Runs n8n locally on port `5678` with workflow state persisted to your user directory (`~/.n8n`).

### 1.2 Running in the Background (PM2 Process Manager)
To run n8n as a resilient background service that auto-restarts on reboots:

```bash
# Install PM2 globally (optional)
npm install -g pm2

# Launch n8n under PM2
pm2 start "npx n8n start" --name "n8n-weather-assistant"

# Save process list
pm2 save
```

---

## 2. Webhook & Public Chat Activation

1. In your n8n workflow canvas:
   - Click on the **When chat message received** node.
   - Verify **Public Chat** is toggled **ON**.
2. Click **Save** in the top right.
3. Toggle the workflow switch in the top bar from **Inactive (⚪)** to **Active (🟢)**.
4. Your public chat trigger URL will be:
   ```text
   http://localhost:5678/webhook/weather-assistant-chat/chat
   ```

---

## 3. Frontend Chat Widget Integration Options

### Option A: Official n8n Chat Embed (Zero Configuration)
Include this snippet in any web page:

```html
<link href="https://cdn.jsdelivr.net/npm/@n8n/chat/dist/style.css" rel="stylesheet" />
<script type="module">
  import { createChat } from 'https://cdn.jsdelivr.net/npm/@n8n/chat/dist/chat.bundle.es.js';

  createChat({
    webhookUrl: 'http://localhost:5678/webhook/weather-assistant-chat/chat',
    initialMessages: [
      "Hello! I'm your AI Weather Assistant. Ask me about the weather in any city! 🌤️"
    ],
    showWelcomeScreen: true
  });
</script>
```

### Option B: Custom Glassmorphism Web App
A pre-built frontend client is provided at:
📁 [`public/index.html`](../public/index.html)

Open `public/index.html` directly in any web browser to interact with your AI Weather Agent through a modern, responsive UI.

---

## 4. Workflow Export & Sanitization Protocol

Before sharing or committing workflow changes:
1. In n8n, click **Workflow Menu (⋮) > Download**.
2. Overwrite [`workflows/weather_agent_workflow.json`](../workflows/weather_agent_workflow.json).
3. Validate the export for syntax and security:
   ```bash
   npm run validate:workflow
   ```

---

## 5. Operations, Maintenance & Monitoring

| Operational Task | Frequency | Procedure |
| :--- | :--- | :--- |
| **API Quota Check** | Weekly | Monitor call volumes in [Groq Console](https://console.groq.com) and [OpenWeatherMap Dashboard](https://home.openweathermap.org/api_keys). |
| **Workflow Backup** | On Change | Validate and commit `workflows/weather_agent_workflow.json` to Git. |
| **Execution Log Pruning** | Monthly | Configure `EXECUTIONS_DATA_PRUNE=true` in `.env` to keep n8n execution database lightweight. |
