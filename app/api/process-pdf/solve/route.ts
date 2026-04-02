import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export const runtime = 'edge';

// Helper to process a single question
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function solveQuestionsBatch(apiKeys: string[], startingKeyIndex: number, questionsBatch: any[], retryCount = 0): Promise<any[]> {
  const maxRetries = Math.max(4, apiKeys.length * 2);
  
  if (!questionsBatch || questionsBatch.length === 0) return [];
  
  try {
    const ai = new GoogleGenAI({ apiKey: apiKeys[startingKeyIndex] });
    let prompt = `You are a math and science expert. Please provide a comprehensive, step-by-step solution for the following ${questionsBatch.length} questions.\n\n`;
    
    questionsBatch.forEach((q, idx) => {
      prompt += `Question ${idx + 1}:\n${q.question}\n`;
      prompt += `Options:\nA) ${q.options.A}\nB) ${q.options.B}\nC) ${q.options.C}\nD) ${q.options.D}\n\n`;
    });
    
    prompt += `Provide concise but thorough solutions.
Use professional mathematical formatting and structured Markdown:
1. Use **bold headings** for major steps.
2. Use LaTeX for all math and chemical formulas.
3. Use bullet points for clear logical deductions.

Output a strictly valid JSON array containing exactly ${questionsBatch.length} objects, in the exact same order as the questions above.
Each object must have this format:
{
  "solution": "Markdown structured solution...",
  "correctOption": "A/B/C/D"
}

Ensure your response is ONLY the JSON array (no markdown code blocks like \`\`\`json). Verify or determine the correct option letter for each question.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [{ text: prompt }],
    });

    const rawText = response.text || '';
    let results: any[] = [];
    
    try {
      results = JSON.parse(rawText);
    } catch {
      const jsonMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        results = JSON.parse(jsonMatch[1].trim());
      } else {
        const arrMatch = rawText.match(/\[[\s\S]*\]/);
        if (arrMatch) {
          results = JSON.parse(arrMatch[0]);
        } else {
            throw new Error("Failed to extract JSON array from response.");
        }
      }
    }
    
    if (!Array.isArray(results) || results.length !== questionsBatch.length) {
       throw new Error(`Expected array of length ${questionsBatch.length}, got ${Array.isArray(results) ? results.length : "non-array"}`);
    }
    
    return questionsBatch.map((q, idx) => ({
      ...q,
      solution: results[idx]?.solution || "*Solution could not be parsed*",
      correctOption: results[idx]?.correctOption || q.correctOption,
    }));

  } catch (error: any) {
    if (retryCount < maxRetries) {
      let nextKeyIndex = startingKeyIndex;
      let delayMs = Math.pow(2, retryCount) * 2000 + Math.random() * 1000;
      
      if (apiKeys.length > 1) {
          // Unconditionally switch to the next key on ANY error (Quota, 503, 500 etc)
          nextKeyIndex = (startingKeyIndex + 1) % apiKeys.length;
          // If it's specifically a quota/rate limit error, we can retry faster because we have a fresh key
          const isQuota = error.message?.toLowerCase().includes('quota') || error.message?.toLowerCase().includes('429') || error.status === 429;
          delayMs = isQuota ? 500 : 1500;
          console.warn(`Error detected. Switching to next API key (index ${nextKeyIndex}).`);
      }

      console.warn(`Error compiling solutions batch. Retrying in ${Math.round(delayMs)}ms... (Attempt ${retryCount + 1}/${maxRetries}):`, error.message);
      await sleep(delayMs);
      return solveQuestionsBatch(apiKeys, nextKeyIndex, questionsBatch, retryCount + 1);
    }
    
    console.error('Error solving questions batch after max retries:', error);
    throw error;
  }
}

export async function POST(req: Request) {
  try {
    const { questions } = await req.json();

    if (!questions || !Array.isArray(questions)) {
      return NextResponse.json({ error: 'No questions provided' }, { status: 400 });
    }

    const apiKeyRaw = process.env.GEMINI_API_KEY;
    if (!apiKeyRaw || apiKeyRaw === 'your_gemini_api_key_here') {
       return NextResponse.json({ error: 'API Key missing' }, { status: 500 });
    }
    
    // Support multiple API keys separated by commas
    const apiKeys = apiKeyRaw.split(',').map(k => k.trim()).filter(Boolean);
    if (apiKeys.length === 0) {
       return NextResponse.json({ error: 'No valid API Keys found' }, { status: 500 });
    }

    // Process questions in sub-batches if necessary
    const batchSize = 10; // Process up to 10 questions at once
    let solvedQuestions: any[] = [];
    
    const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    
    try {
      for (let i = 0; i < questions.length; i += batchSize) {
        if (i > 0) {
          await sleep(3000); // Backoff between API calls
        }
        
        const chunk = questions.slice(i, i + batchSize);
        const keyIndex = Math.floor(i / batchSize) % apiKeys.length;
        
        const batchResults = await solveQuestionsBatch(apiKeys, keyIndex, chunk);
        solvedQuestions.push(...batchResults);
      }
    } catch (error: any) {
      console.warn("Batch failed completely. Salvaging parsed questions:", error.message);
      // Gracefully handle exhaustion, populate remaining with placeholders
      const remainingQuestions = questions.slice(solvedQuestions.length).map((q: any) => ({
        ...q,
        solution: "*Error generating solution: Quota exceeded or API error. Please try generating solutions later.*",
      }));
      solvedQuestions.push(...remainingQuestions);
    }

    return NextResponse.json({ questions: solvedQuestions });

  } catch (error: any) {
    console.error('Error in solution generation:', error);
    return NextResponse.json({ error: error.message || 'Failed to generate solutions' }, { status: 500 });
  }
}
