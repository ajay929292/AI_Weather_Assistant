# Phase 2: Credentials Setup & Configuration Guide

This guide provides step-by-step instructions for acquiring and configuring the required credentials in **n8n** for the **AI-Powered Weather Agent** using **Groq**.

---

## 1. Obtaining API Keys

### 1.1 Groq API Key (Free & Ultra-Fast)
1. Visit **[Groq Cloud Console](https://console.groq.com/keys)**.
2. Sign in with Google, GitHub, or email.
3. Click **Create API Key** (name it `n8n-weather-assistant`).
4. Copy your key (starts with `gsk_...`).
5. *Groq provides free, extremely high-speed access to `gpt-oss-120b` with native tool-calling capabilities.*

### 1.2 OpenWeatherMap API Key
1. Visit **[OpenWeatherMap](https://home.openweathermap.org/users/sign_up)** and create a free account.
2. Navigate to **API keys** in your account dashboard.
3. Generate or copy your Default API key (a 32-character hexadecimal string).
4. > [!NOTE]
   > Newly created OpenWeatherMap API keys take **10 to 30 minutes** to activate globally on their servers.

---

## 2. Pre-Flight Verification

Before adding credentials to n8n, verify them locally using the built-in validator scripts:

### Test Groq
```bash
npm run test:groq <YOUR_GROQ_API_KEY>
```

### Test OpenWeatherMap
```bash
npm run test:weather <YOUR_OPENWEATHER_API_KEY> "Mumbai"
```

### Unified Verification (via `.env`)
1. Copy `.env.example` to `.env`:
   ```bash
   copy .env.example .env
   ```
2. Paste your keys in `.env`.
3. Run:
   ```bash
   npm run verify:credentials
   ```

---

## 3. Configuring Credentials in Local n8n

1. Start your local n8n instance:
   ```bash
   npm start
   ```
2. Open **`http://localhost:5678`** in your browser.
3. In the left sidebar, click **Credentials (🔑)** > **Add Credential**.

### 3.1 Groq Credential
- Search for: **Groq API**
- Name: `Groq account`
- **API Key**: Paste your `gsk_...` key from Groq Console.
- Click **Save**.

### 3.2 OpenWeatherMap Credential
- Search for: **Query Auth** (or **Header Auth**)
- Name: `OpenWeatherMap API Key`
- **Name**: `appid`
- **Value**: Paste your 32-character OpenWeatherMap API key.
- Click **Save**.

---

## 4. Credential Mapping Reference

| Component | n8n Node Type | Credential Type in n8n | Parameter Link |
| :--- | :--- | :--- | :--- |
| **LLM Reasoning** | `@n8n/n8n-nodes-langchain.lmChatGroq` | `groqApi` | Injected into Model sub-node (`gpt-oss-120b`) |
| **Weather Tool** | `@n8n/n8n-nodes-langchain.toolHttpRequest` | `httpQueryAuth` / `openWeatherMapApi` | Injected into Tool sub-node `appid` param |
