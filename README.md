# Samarth OS 

Samarth OS is a personalized AI assistant interface powered by Gemini 3.6 Flash. It features an emotional, adaptable personality, voice interactions, and a clean futuristic UI.

## Features

- **Dynamic Persona**: Samarth adapts its mood and tone based on context (Normal mode) or provides highly sarcastic and witty responses (Too Witty mode).
- **Voice Synthesis**: Connects with browser text-to-speech to read responses aloud. Prioritizes natural and Hindi/Indian voices if available.
- **Voice Recognition**: Allows you to speak to Samarth via Web Speech API.
- **Multi-Key Setup**: Built to bypass free-tier rate limits by rotating through multiple Gemini API keys automatically.
- **Passcode Locked**: Initial lock screen (Passcode: 29).

## Prerequisites

- Node.js (v18+ recommended)
- A Gemini API Key from [Google AI Studio](https://aistudio.google.com/)

## Installation

1. **Clone the repository:**
   ```bash
   git clone <your-repo-url>
   cd <your-repo-name>
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   - Copy `.env.example` to `.env`.
   - Add your Gemini API Key(s) to the `.env` file.
   ```bash
   cp .env.example .env
   ```

4. **Start the application:**
   ```bash
   npm run dev
   ```

## Environment Variables

Check the `.env.example` file. You can configure multiple API keys to handle rate limits on the free tier:

```env
GEMINI_API_KEY="YOUR_API_KEY_HERE"
# Optional secondary keys
GEMINI_API_KEY_2="SECOND_KEY"
GEMINI_API_KEYS="KEY3,KEY4"
```

## Available Scripts

- `npm run dev`: Starts the development server.
- `npm run build`: Builds the app for production (client and server).
- `npm run start`: Runs the compiled production server.
- `npm run samarth`: Starts the CLI mode of Samarth with **full system execution powers**.

## Using Samarth CLI (Full Power Mode)

Samarth OS comes with a powerful command-line interface. Just like Jarvis, the CLI version has **full access to your local machine** via function calling.

To start it:
```bash
npm run samarth
```

Once running, you can talk to Samarth naturally and ask it to perform system-level tasks. For example:
- *"List all the files in my downloads folder"*
- *"Check my system memory and CPU usage"*
- *"Create a new folder called 'ProjectAlpha' and add a Python script inside it that prints 'Hello'"*

**Warning:** Since Samarth has full execution power in CLI mode, be careful about the commands you ask it to run!

## Note

The `.env` file is excluded from git tracking via `.gitignore` to prevent leaking API keys. Make sure you never commit your actual `.env` file to a public repository!
