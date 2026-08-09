import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import readline from "readline";
import { exec } from "child_process";
import util from "util";

const execPromise = util.promisify(exec);
dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

console.log("==================================================");
console.log("🤖  SAMARTH CLI MODE ACTIVATED (FULL POWER)");
console.log("==================================================");
console.log("Samarth has access to your local command line.");
console.log("Type 'exit' to quit.\n");

const systemInstruction = `You are Samarth, an incredibly capable AI operating system running on the user's local machine via CLI. 
You have been granted FULL POWER to execute shell commands on the local machine using the 'execute_command' tool.
Be helpful, clever, and professional like Jarvis.
If the user asks you to do something on their computer (e.g., list files, check system stats, create a file, open an app), use the 'execute_command' tool to run the appropriate shell command and then summarize the output.`;

const executeCommandDeclaration = {
  name: "execute_command",
  description: "Execute a shell command on the local machine and return its output.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      command: {
        type: Type.STRING,
        description: "The shell command to execute (e.g., 'ls -la', 'uname -a', 'dir')",
      },
    },
    required: ["command"],
  },
};

let chatSession = ai.chats.create({
  model: 'gemini-3.6-flash',
  config: {
    systemInstruction: systemInstruction,
    tools: [{ functionDeclarations: [executeCommandDeclaration] }],
  }
});

async function chat() {
  rl.question("You: ", async (input) => {
    if (input.toLowerCase() === 'exit' || input.toLowerCase() === 'quit') {
      console.log("Samarth: Goodbye.");
      rl.close();
      return;
    }
    
    if (input.trim() === '') {
      chat();
      return;
    }

    try {
      console.log("\n[Samarth is thinking...]");
      
      let response = await chatSession.sendMessage({ message: input });
      
      while (response.functionCalls && response.functionCalls.length > 0) {
        const functionCall = response.functionCalls[0];
        if (functionCall.name === "execute_command") {
          const cmd = functionCall.args.command;
          console.log(`\n[Samarth executing command: ${cmd}]`);
          
          let cmdOutput = "";
          try {
            const { stdout, stderr } = await execPromise(cmd);
            cmdOutput = stdout + (stderr ? `\nSTDERR:\n${stderr}` : "");
            console.log(cmdOutput.trim() || "[Command executed with no output]");
          } catch (error) {
            cmdOutput = `Error executing command: ${error.message}`;
            console.log(`[${cmdOutput}]`);
          }
          
          response = await chatSession.sendMessage({
            message: [{
              role: "user",
              parts: [{
                functionResponse: {
                  name: "execute_command",
                  response: { output: cmdOutput }
                }
              }]
            }]
          });
        }
      }
      
      console.log("\nSamarth: " + response.text.trim() + "\n");
      chat();
    } catch (err) {
      console.error("\nError:", err.message);
      chat();
    }
  });
}

chat();

