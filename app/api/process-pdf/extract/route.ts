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

    // Phase 1: Extraction Only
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
          text: `Extract all multiple-choice questions from this PDF.
For each question, provide:
- The question text.
- The options (A, B, C, D).
- The correct option letter ONLY if explicitly provided in an answer key; otherwise null.

Formatting Instructions:
1. LATEX: Convert all mathematical expressions, scientific notation, and chemical formulas to LaTeX (e.g., use $PbI_2$ instead of PbI2, and $7.0 \\times 10^{-9}$ instead of 7.0x10^-9).
2. NO DUPLICATION: Replace plain text with LaTeX. Do NOT include both the original and the LaTeX version (e.g., avoid "PbI2$PbI_2$").
3. CASING: Convert text that is entirely in ALL-CAPS to sentence case (e.g., "If the angle between..." instead of "IF ANGLE BETWEEN..."). Ensure mathematical variables and LaTeX symbols preserve their specific casing.
4. CLEANUP: Remove any text extraction artifacts, such as repeated characters or words that sometimes occur in PDF processing.
5. IMAGES: If a question refers to an image, provide a concise description in brackets: [Image: description].
6. Return a JSON array.`,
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
              correctOption: { type: Type.STRING, nullable: true, description: 'The correct option letter if found, else null' },
            },
            required: ['question', 'options', 'correctOption'],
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
    console.error('Error extracting questions:', error);
    return NextResponse.json({ error: error.message || 'Failed to extract questions' }, { status: 500 });
  }
}
