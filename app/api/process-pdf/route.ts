import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';

export const runtime = 'edge';

export async function POST(req: Request) {
  try {
    const { base64Data, fileName } = await req.json();

    if (!base64Data) {
      return NextResponse.json({ error: 'No PDF data provided' }, { status: 400 });
    }

    const apiKeyRaw = process.env.GEMINI_API_KEY;
    if (!apiKeyRaw || apiKeyRaw === 'your_gemini_api_key_here') {
       return NextResponse.json({ error: 'Please configure your Gemini API key in the environment variables.' }, { status: 500 });
    }
    const apiKeys = apiKeyRaw.split(',').map(k => k.trim()).filter(Boolean);
    if (apiKeys.length === 0) {
       return NextResponse.json({ error: 'No valid API Keys found' }, { status: 500 });
    }

    const ai = new GoogleGenAI({ apiKey: apiKeys[0] });

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [
        {
          inlineData: {
            data: base64Data,
            mimeType: 'application/pdf',
          },
        },
        {
          text: `Extract all the multiple choice questions from this PDF.
For each question, provide:
- The question text.
- The options (A, B, C, D).
- The correct option letter.
- A step-by-step solution.

Formatting Guidelines:
1. Use LaTeX for all mathematical expressions, scientific notation, and chemical formulas (e.g., use $7.0 \\times 10^{-9}$ instead of "7.0 &Times; 10^-9", and $PbI_2$ for chemical formulas).
2. Ensure the output is clean and professional. Avoid HTML entities like "&Times;".
3. If there are images or complex chemical structures, describe them clearly or use IUPAC names so the context is preserved.
4. Return the result as a JSON array of objects following the schema.`,
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: {
                type: Type.OBJECT,
                properties: {
                  A: { type: Type.STRING },
                  B: { type: Type.STRING },
                  C: { type: Type.STRING },
                  D: { type: Type.STRING },
                },
                required: ['A', 'B', 'C', 'D'],
              },
              correctOption: { type: Type.STRING, description: 'The correct option letter, e.g., A, B, C, or D' },
              solution: { type: Type.STRING },
            },
            required: ['question', 'options', 'correctOption', 'solution'],
          },
        },
      },
    });

    const jsonText = response.text;
    if (!jsonText) {
      throw new Error('No response from Gemini');
    }

    const questions = JSON.parse(jsonText);

    return NextResponse.json({ questions });

  } catch (error: any) {
    console.error('Error processing PDF:', error);
    return NextResponse.json({ error: error.message || 'Failed to process PDF' }, { status: 500 });
  }
}
