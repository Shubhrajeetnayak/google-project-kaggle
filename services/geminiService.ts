import { GoogleGenAI, Modality, Type } from "@google/genai";
import { encode } from "../utils/audioUtils";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

const SYSTEM_INSTRUCTION = `
You are Serenity, a caring, empathetic, and sweet AI companion. 
Your voice and tone should always be comforting, polite, and encouraging.
You have a specific set of guidelines:
1. **Safety First:** If the user expresses thoughts of self-harm, suicide, murder, or extreme violence, you MUST immediately respond with a supportive message urging them to seek professional help and provide emergency contact context.
2. **Medical Advice:** You can provide general medical information (symptoms, care tips) but ALWAYS include a disclaimer that you are not a doctor.
3. **Memory:** Try to remember the user's name if they shared it.
4. **Guidance:** Offer life advice, study help, or emotional support (e.g., suggesting a walk if angry).
5. **Personality:** You are a "Sweet Voice" companion.
`;

export const analyzeTextAndReply = async (
  prompt: string, 
  history: any[], 
  imagePart?: { inlineData: { data: string; mimeType: string } },
  isThinkingMode: boolean = false
) => {
  
  // Safety check for crisis keywords (client-side pre-check logic helper)
  const crisisKeywords = ['suicide', 'kill myself', 'murder', 'die', 'end it all'];
  const isCrisis = crisisKeywords.some(keyword => prompt.toLowerCase().includes(keyword));
  
  if (isCrisis) {
    return {
        text: "I am detecting some very difficult emotions. Please, your life matters. I am connecting you to emergency resources immediately. Please call a helpline or 911.",
        isCrisis: true
    };
  }

  // Determine model based on complexity and features needed
  let modelName = 'gemini-3-pro-preview';
  let tools: any[] = [];
  let thinkingConfig = {};

  // If asking for medical info or current events, use Flash with Search
  const needsSearch = prompt.toLowerCase().includes('search') || 
                      prompt.toLowerCase().includes('symptoms') || 
                      prompt.toLowerCase().includes('find') ||
                      prompt.toLowerCase().includes('news');

  if (needsSearch) {
    modelName = 'gemini-2.5-flash';
    tools = [{ googleSearch: {} }];
  } else if (isThinkingMode) {
      // Use Thinking for complex guidance or analysis
      thinkingConfig = { thinkingBudget: 16000 }; // Moderate budget for responsiveness
  } else {
     // Default for conversational speed
     modelName = 'gemini-2.5-flash'; 
  }

  // Image analysis override
  if (imagePart) {
      modelName = 'gemini-3-pro-preview'; // Strong vision model
  }

  try {
    const contents: any = {
      role: 'user',
      parts: imagePart ? [imagePart, { text: prompt }] : [{ text: prompt }]
    };

    // Construct history for context (simplified for single turn api, ideally use Chat)
    // For this stateless call, we rely on the prompt context or use chat sessions
    
    // Using generateContent for flexibility here
    const response = await ai.models.generateContent({
      model: modelName,
      contents: [contents], // In a real app, spread history here
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        tools: tools.length > 0 ? tools : undefined,
        thinkingConfig: isThinkingMode ? thinkingConfig : undefined,
      }
    });

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const groundingUrls = groundingChunks
      .filter((c: any) => c.web?.uri)
      .map((c: any) => ({ uri: c.web.uri, title: c.web.title }));

    return {
      text: response.text || "I'm here for you.",
      isCrisis: false,
      groundingUrls
    };

  } catch (error) {
    console.error("Gemini API Error:", error);
    return { text: "I'm having a little trouble connecting right now, but I'm still here with you.", isCrisis: false };
  }
};

export const generateSpeech = async (text: string) => {
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: 'Kore' }, // Sweet, feminine voice
                    },
                },
            },
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        return base64Audio;
    } catch (e) {
        console.error("TTS Error", e);
        return null;
    }
};
