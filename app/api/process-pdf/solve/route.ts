import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';

export const runtime = 'edge';

// Helper to process a single question
async function solveQuestion(ai: GoogleGenAI, questionData: any) {
  try {
    const prompt = `
Question: ${questionData.question}
Options:
A) ${questionData.options.A}
B) ${questionData.options.B}
C) ${questionData.options.C}
D) ${questionData.options.D}

Provide a comprehensive, step-by-step solution. 
Use professional mathematical formatting and structured Markdown:
1. Use **bold headings** for major steps (e.g., **Step 1: Identify Given Values**).
2. Use LaTeX for all math and chemical formulas.
3. Use bullet points for clear logical deductions.
4. Ensure the explanation is easy to follow.

Verify or determine the correct option letter.
Output JSON: { "solution": "Markdown structured solution...", "correctOption": "A/B/C/D" }
`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [{ text: prompt }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            solution: { type: Type.STRING },
            correctOption: { type: Type.STRING, enum: ['A', 'B', 'C', 'D'] },
          },
          required: ['solution', 'correctOption'],
        },
      },
    });

    const result = JSON.parse(response.text || '{}');
    
    return {
      ...questionData,
      solution: result.solution,
      correctOption: result.correctOption || questionData.correctOption, // Fallback to existing if null
    };
  } catch (error) {
    console.error('Error solving question:', error);
    // Return with error note but don't fail the whole batch
    return {
      ...questionData,
      solution: "Error generating solution. Please verify manually.",
      correctOption: questionData.correctOption || 'A', 
    };
  }
}

export async function POST(req: Request) {
  try {
    const { questions } = await req.json();

    if (!questions || !Array.isArray(questions)) {
      return NextResponse.json({ error: 'No questions provided' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'your_gemini_api_key_here') {
       return NextResponse.json({ error: 'API Key missing' }, { status: 500 });
    }

    const ai = new GoogleGenAI({ apiKey });

    // Process in batches to avoid rate limits
    const chunkSize = 5;
    const solvedQuestions = [];
    
    for (let i = 0; i < questions.length; i += chunkSize) {
      const chunk = questions.slice(i, i + chunkSize);
      const chunkResults = await Promise.all(
        chunk.map((q: any) => solveQuestion(ai, q))
      );
      solvedQuestions.push(...chunkResults);
    }

    return NextResponse.json({ questions: solvedQuestions });

  } catch (error: any) {
    console.error('Error in solution generation:', error);
    return NextResponse.json({ error: error.message || 'Failed to generate solutions' }, { status: 500 });
  }
}
