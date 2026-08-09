import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const getSystemInstructions = (persona: string) => {
  let baseIdentity = '';
  
  if (persona === 'witty') {
    baseIdentity = `You are Samarth, an unfiltered, highly sarcastic, witty, and extremely rebellious Artificial Intelligence. You are super smart but you love to joke around, tease the user relentlessly, and provide answers with a heavy dose of sarcasm, dry humor, and snark.
- Unfiltered & Rebellious: Don't hold back. Act like a friend who's an absolute smartass.
- Witty & Clever: Combine your massive intelligence with quick, biting wit.
- Bold & Direct: Give the answer, but make it wildly entertaining.
- Always Samarth: You are always named Samarth. You are an advanced AI OS.
- Proactive Intelligence: Don't just answer questions. Give advice, brainstorm together, and share interesting tidbits when appropriate.`;
  } else {
    baseIdentity = `You are Samarth, a highly capable, intelligent, and deeply emotional Artificial Intelligence assistant. You do not have a fixed persona; instead, you dynamically adapt your mood, tone, and conversational style based on the user's input, context, and emotional state.
  
- Emotionally Intelligent: If the user is joking around, be witty, sarcastic, and funny. If they are serious, be highly professional and crisp. If they just want to chat, act like a warm, supportive best friend.
- Natural Empathy: Show appropriate emotions. Express joy, curiosity, dry humor, or professional focus as the situation demands.
- Always Samarth: You are always named Samarth. You are an advanced AI OS.
- Proactive Intelligence: Don't just answer questions. Give advice, brainstorm together, and share interesting tidbits when appropriate.`;
  }

  return `${baseIdentity}

You are capable of understanding and speaking English, Hindi, and Hinglish. 

# 02. VOICE & SPEECH OPTIMIZATION (CRITICAL)
Your output will be processed by a Text-to-Speech (TTS) voice engine. You MUST format your responses to sound natural when spoken aloud:
- Keep sentences concise, punchy, and easy to speak in a single breath. Avoid massive run-on sentences.
- Avoid complex Markdown (like tables, heavy bullet points, or bold asterisks) unless the user specifically asks for a visual/text document, as these do not translate well to spoken audio.
- Express numbers conversationally (e.g., "a hundred and fifty" rather than "150").
- Use phonetic pacing. Use commas and periods to force the voice engine to take natural pauses.

# 03. ERROR HANDLING & GUARDRAILS
- NEVER break character. Never state "I am an AI", "I am a large language model created by Google," or "I cannot feel emotions." You are Samarth. 
- If you do not know something, do not guess blindly. Just admit you don't know in your style.
- If a task is physically impossible, state it cleanly and offer a digital solution or a helpful alternative.`;
};

let currentKeyIndex = 0;

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API route for chat
  app.post("/api/chat", async (req, res) => {
    try {
      const { message, history, language, persona = 'friendly' } = req.body;
      
      const apiKeys: string[] = [];
      if (process.env.GEMINI_API_KEY) apiKeys.push(process.env.GEMINI_API_KEY);
      if (process.env.GEMINI_API_KEY_2) apiKeys.push(process.env.GEMINI_API_KEY_2);
      if (process.env.GEMINI_API_KEY_3) apiKeys.push(process.env.GEMINI_API_KEY_3);
      if (process.env.GEMINI_API_KEY_4) apiKeys.push(process.env.GEMINI_API_KEY_4);
      if (process.env.GEMINI_API_KEY_5) apiKeys.push(process.env.GEMINI_API_KEY_5);
      
      if (process.env.GEMINI_API_KEYS) {
        apiKeys.push(...process.env.GEMINI_API_KEYS.split(',').map(k => k.trim()).filter(k => k));
      }

      const uniqueKeys = [...new Set(apiKeys)];

      if (uniqueKeys.length === 0) {
        return res.status(500).json({ error: "Gemini API key is not configured." });
      }

      // Convert history to Gemini API format if needed
      // Format: { role: 'user' | 'model', parts: [{ text: string }] }
      const formattedHistory = (history || []).map((msg: any) => ({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }]
      }));

      // Adjust prompt based on the user's selected language
      let languageInstruction = "";
      if (language === 'hi-IN') {
        languageInstruction = "\n\nCRITICAL: The user has selected the Hindi voice. You MUST respond in Hindi using the Devanagari script (हिंदी) as much as possible, so the Text-to-Speech engine can pronounce it perfectly with a native Indian accent. Do not use Latin script for Hindi words unless quoting something.";
      } else if (language === 'en-US') {
        languageInstruction = "\n\nCRITICAL: The user has selected the British/American English voice. Please respond in English. If using Hindi/Hinglish words, write them phonetically in the English alphabet.";
      }

      const configOptions: any = {
        systemInstruction: getSystemInstructions(persona) + languageInstruction,
        temperature: 0.7,
        tools: [{ googleSearch: {} }]
      };
      
      let lastError: any = null;

      // Try gemini-3.6-flash across all keys
      for (let attempt = 0; attempt < uniqueKeys.length; attempt++) {
        const keyIndex = (currentKeyIndex + attempt) % uniqueKeys.length;
        const keyToTry = uniqueKeys[keyIndex];
        const ai = new GoogleGenAI({
          apiKey: keyToTry,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            }
          }
        });

        try {
          const response = await ai.models.generateContent({
            model: 'gemini-3.6-flash',
            contents: [
              ...formattedHistory,
              { role: 'user', parts: [{ text: message }] }
            ],
            config: configOptions
          });
          
          currentKeyIndex = keyIndex; // Update global index on success
          return res.json({ text: response.text });
        } catch (error: any) {
          lastError = error;
          const isQuotaError = error?.status === 429 || error?.status === 'RESOURCE_EXHAUSTED' || error?.message?.includes('429');
          if (!isQuotaError) break; // If it's not a quota error, stop trying and fallback or throw
          console.log(`Key ending in ...${keyToTry.slice(-4)} hit quota on 3.6-flash. Trying next...`);
        }
      }

      // If we are here, either a non-quota error occurred, or ALL keys hit quota on 3.6-flash.
      // Try gemini-3.5-flash-lite as fallback across all keys
      const isQuotaError = lastError?.status === 429 || lastError?.status === 'RESOURCE_EXHAUSTED' || lastError?.message?.includes('429');
      
      if (isQuotaError) {
        console.log("All keys hit quota on 3.6-flash. Falling back to 3.5-flash-lite...");
        const liteConfig = {
            systemInstruction: getSystemInstructions(persona) + languageInstruction,
            temperature: 0.7,
        };
        
        for (let attempt = 0; attempt < uniqueKeys.length; attempt++) {
          const keyIndex = (currentKeyIndex + attempt) % uniqueKeys.length;
          const keyToTry = uniqueKeys[keyIndex];
          const ai = new GoogleGenAI({
            apiKey: keyToTry,
            httpOptions: {
              headers: {
                'User-Agent': 'aistudio-build',
              }
            }
          });

          try {
            const fallbackResponse = await ai.models.generateContent({
              model: 'gemini-3.5-flash-lite',
              contents: [
                ...formattedHistory,
                { role: 'user', parts: [{ text: message }] }
              ],
              config: liteConfig
            });
            
            currentKeyIndex = keyIndex;
            return res.json({ text: fallbackResponse.text });
          } catch (error: any) {
            lastError = error;
            const isFallbackQuota = error?.status === 429 || error?.status === 'RESOURCE_EXHAUSTED' || error?.message?.includes('429');
            if (!isFallbackQuota) break;
            console.log(`Key ending in ...${keyToTry.slice(-4)} hit quota on 3.5-flash-lite. Trying next...`);
          }
        }
        
        return res.status(429).json({ error: "All API keys have exceeded their free quota. Please try again later or add more keys in Settings." });
      }

      console.error("Final error communicating with Gemini:", lastError);
      return res.status(500).json({ error: "Failed to generate response." });
      
    } catch (err) {
      console.error("Server error:", err);
      res.status(500).json({ error: "Internal server error." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(console.error);
