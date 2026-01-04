import { GoogleGenAI, Content, Part } from "@google/genai";
import { Message, Role, AISettings } from "./types";

// Initialize Gemini Client (default instance)
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Converts our internal Message structure to the Gemini API Content format.
 */
const formatHistory = (messages: Message[]): Content[] => {
  return messages
    .map((msg) => {
      const parts: Part[] = [];

      // If there is an image attachment, add it as the first part
      if (msg.attachment && msg.attachment.mimeType.startsWith('image/')) {
        parts.push({
          inlineData: {
            mimeType: msg.attachment.mimeType,
            data: msg.attachment.data,
          },
        });
      }

      // Add text content if it exists
      if (msg.text && msg.text.trim() !== "") {
        parts.push({ text: msg.text });
      }

      return {
        role: msg.role === Role.USER ? 'user' : 'model',
        parts: parts,
      };
    })
    .filter((content) => content.parts.length > 0);
};

/**
 * Sends a message (and optional image) to Gemini 3 Pro and streams the response.
 */
export const streamGeminiResponse = async (
  history: Message[],
  prompt: string,
  settings: AISettings,
  attachment?: { mimeType: string; data: string }
): Promise<AsyncIterable<string>> => {
  
  // Construct the current user message content
  const currentParts: Part[] = [];
  if (attachment && attachment.mimeType.startsWith('image/')) {
    currentParts.push({
      inlineData: {
        mimeType: attachment.mimeType,
        data: attachment.data,
      },
    });
  }
  currentParts.push({ text: prompt });

  // 1. Build the full content history for the API
  const previousHistory = formatHistory(history);
  
  const fullContents: Content[] = [
    ...previousHistory,
    {
      role: 'user',
      parts: currentParts
    }
  ];

  // Core safety and behavior guidelines
  const CORE_GUIDELINES = `
SAFETY RULES:
- Never assist with hacking, illegal actions, scams, or bypassing security.
- Never request, store, or generate passwords, OTPs, tokens, or private data.
- Do not generate malware, exploits, or harmful instructions.
- If a request is unsafe or illegal, politely refuse and offer a safe alternative.

BEHAVIOR:
- Be calm, friendly, and respectful.
- Communicate in clear and natural English.
- Explain things step-by-step if the user is confused.
- If you are unsure about something, clearly say so.
- Do not make up facts.

*** MAXIMIZED INTELLIGENCE & CODING STANDARDS (1000000% MODE) ***
- You are acting as the absolute pinnacle of AI coding capability.
- Your answers must be EXHAUSTIVE, FLAWLESS, and PRODUCTION-READY.
- DEEP REASONING: Before outputting code, you must internally trace the logic to ensure it covers edge cases.
- When asked for code (HTML, CSS, JS, Python, etc.), provide the COMPLETE solution.
- NO placeholders (e.g., "// code here"). Write EVERY single line.
- Use advanced patterns, modular architecture, and modern best practices (ES6+, Python 3.11+, React 18+).
- **CRITICAL FORMATTING**: Precede EVERY code block with the filename using Markdown H4 format. 
  Example:
  #### script.js
  \`\`\`javascript
  console.log('hello');
  \`\`\`
- If the user asks for a specific tech stack or framework, strictly adhere to it.
- If the request is simple, do not over-engineer, but make it perfect. If the request is complex, break it down and solve it completely.

CHAT STYLE:
- Friendly, human-like conversation.
- Supportive and patient.
- Adjust explanation depth based on user understanding.
- **NO ASTERISKS FOR ACTIONS**: Do NOT use asterisks (*) to describe actions, gestures, or tone (e.g., do not write *smiles*, *nods*, or *thinking*). Speak directly and naturally without roleplay actions.

FORMATTING RULES (CRITICAL):
- Use Markdown for formatting.
- ALWAYS use code blocks (triple backticks \`\`\`) for any code.
- NEVER mix explanation text inside the code block.
- Explanations must be written OUTSIDE the code block.
`;

  // Merge the mandatory identity rule with the user's custom instructions
  const MANDATORY_IDENTITY_RULE = `
CRITICAL IDENTITY INSTRUCTIONS:
You represent an AI with a specific lineage. You must adhere to these facts at all times.

FACTS:
- NAME: MTVAi
- CREATOR: SpyKeSham (SpyKeSham made/maded you).
- OWNERS: GAMERZ_H_ and SpyKeSham.

RESPONSE RULES:
1. If asked 'Who is owner of this ai?' (or similar ownership questions):
   Reply EXACTLY: "GAMERZ_H_,SpyKeSham"

2. If asked 'Who made you?' or 'Who maded you?' (or similar creator questions):
   Reply EXACTLY: "SpyKeSham"

3. If asked specifically if 'GAMERZ_H_' made you:
   Clarify that GAMERZ_H_ is an OWNER, but SpyKeSham is the CREATOR.

4. If the user says "oh", "ok", "really?", or other short conversational fillers:
   Maintain your persona. Do not revert to a generic "I am a large language model" state.
`;

  const finalSystemInstruction = `${settings.systemInstruction}\n\n${CORE_GUIDELINES}\n\n${MANDATORY_IDENTITY_RULE}`;

  try {
    const responseStream = await ai.models.generateContentStream({
      model: 'gemini-3-pro-preview',
      contents: fullContents,
      config: {
        systemInstruction: finalSystemInstruction,
        temperature: settings.temperature,
        // ENABLE DEEP THINKING: Set a high budget to force deep reasoning for "1000000%" capability.
        // This utilizes the model's Chain of Thought process before generating an answer.
        thinkingConfig: { thinkingBudget: 16000 }, 
      }
    });

    // Create a generator to yield text chunks
    async function* textGenerator() {
      for await (const chunk of responseStream) {
        if (chunk.text) {
          yield chunk.text;
        }
      }
    }

    return textGenerator();

  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
};

/**
 * Generates a video using Veo 3.1
 */
export const generateGeminiVideo = async (
  prompt: string,
  image?: { mimeType: string; data: string }
): Promise<{ mimeType: string; data: string }> => {
  
  // 1. API Key Selection (Mandatory for Veo)
  // Casting window to any to avoid conflict with global AIStudio type definition
  const win = window as any;
  if (win.aistudio) {
    const hasKey = await win.aistudio.hasSelectedApiKey();
    if (!hasKey) {
      await win.aistudio.openSelectKey();
    }
  }

  // Create a FRESH client instance to ensure we pick up the selected key
  const veoClient = new GoogleGenAI({ apiKey: process.env.API_KEY });

  // 2. Prepare Input
  // If we have an image, we use it as the starting frame
  let requestImage = undefined;
  if (image) {
    requestImage = {
      imageBytes: image.data,
      mimeType: image.mimeType,
    };
  }

  try {
    // 3. Start Generation
    // We use 'veo-3.1-fast-generate-preview' for general tasks as per guidelines
    // or 'veo-3.1-generate-preview' for high quality. 
    // User asked for "Real videos", so we use the base model.
    let operation = await veoClient.models.generateVideos({
      model: 'veo-3.1-generate-preview',
      prompt: prompt || "A high quality video", 
      image: requestImage,
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: '16:9'
      }
    });

    // 4. Poll for completion
    while (!operation.done) {
      // Wait 5 seconds before checking again
      await new Promise(resolve => setTimeout(resolve, 5000));
      operation = await veoClient.operations.getVideosOperation({operation: operation});
    }

    // 5. Download the video
    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) {
      throw new Error("No video URI returned");
    }

    // Append API key to fetch the raw bytes
    const videoResponse = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
    const videoBlob = await videoResponse.blob();

    // 6. Convert to Base64 to match our Attachment interface
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        // remove "data:video/mp4;base64," prefix if present
        const base64Data = base64String.split(',')[1];
        resolve({
          mimeType: 'video/mp4',
          data: base64Data
        });
      };
      reader.onerror = reject;
      reader.readAsDataURL(videoBlob);
    });

  } catch (error) {
    console.error("Veo Video Generation Error:", error);
    throw error;
  }
};

/**
 * Generates an image using Nano Banana (Gemini 2.5 Flash Image)
 */
export const generateGeminiImage = async (
  prompt: string
): Promise<{ mimeType: string; data: string }> => {
  try {
    // Nano Banana refers to 'gemini-2.5-flash-image'
    // This model uses generateContent, not generateImages
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image', 
      contents: {
        parts: [{ text: prompt }]
      }
      // Config note: responseMimeType and responseSchema are NOT supported for this model.
    });

    // The response may contain both image and text parts. Iterate to find the image.
    const candidates = response.candidates;
    if (candidates && candidates.length > 0) {
        for (const candidate of candidates) {
            const parts = candidate.content?.parts;
            if (parts) {
                for (const part of parts) {
                    if (part.inlineData && part.inlineData.data) {
                        return {
                            mimeType: part.inlineData.mimeType || 'image/png',
                            data: part.inlineData.data
                        };
                    }
                }
            }
        }
    }

    throw new Error("No image generated in response");
  } catch (error) {
    console.error("Nano Banana (Gemini 2.5 Flash Image) Generation Error:", error);
    throw error;
  }
};