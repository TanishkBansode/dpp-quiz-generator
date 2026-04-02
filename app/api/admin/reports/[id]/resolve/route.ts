import { NextResponse } from 'next/server';
import { initFirebase } from '@/lib/firebase';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore/lite';
import { GoogleGenAI } from '@google/genai';

export const runtime = 'edge';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const authHeader = req.headers.get('Authorization');
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
    
    if (authHeader !== `Bearer ${adminPassword}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { action, correctOption, solution } = body;

    if (!['manual', 'regenerate'].includes(action)) {
       return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    const { db } = initFirebase();
    if (!db) {
      return NextResponse.json({ error: 'Firebase not initialized' }, { status: 500 });
    }

    // 1. Get the report
    const reportRef = doc(db, 'reports', id);
    const reportSnap = await getDoc(reportRef);

    if (!reportSnap.exists()) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }

    const reportData = reportSnap.data();
    const { quizId, questionIndex } = reportData;

    // 2. Get the quiz
    const quizRef = doc(db, 'quizzes', quizId);
    const quizSnap = await getDoc(quizRef);

    if (!quizSnap.exists()) {
       return NextResponse.json({ error: 'Quiz not found' }, { status: 404 });
    }

    const quizData = quizSnap.data();
    const questions = quizData.questions;

    if (!questions || !questions[questionIndex]) {
       return NextResponse.json({ error: 'Question not found in quiz' }, { status: 404 });
    }

    const targetQuestion = questions[questionIndex];
    let newSolution = solution;
    let newCorrectOption = correctOption;

    if (action === 'regenerate') {
      const apiKeyRaw = process.env.GEMINI_API_KEY;
      if (!apiKeyRaw || apiKeyRaw === 'your_gemini_api_key_here') {
         return NextResponse.json({ error: 'API Key missing' }, { status: 500 });
      }
      const apiKeys = apiKeyRaw.split(',').map(k => k.trim()).filter(Boolean);
      const targetApiKey = apiKeys[0]; // Using first available key
      
      const ai = new GoogleGenAI({ apiKey: targetApiKey });
      
      const prompt = `You are a math and science expert. Please provide a comprehensive, step-by-step solution for the following question.
Question:
${targetQuestion.question}

Options:
A) ${targetQuestion.options.A}
B) ${targetQuestion.options.B}
C) ${targetQuestion.options.C}
D) ${targetQuestion.options.D}

Provide a concise but thorough solution. Let's make sure the correct option is indeed correct according to the generated logic. The user reported that the previous solution or answer was incorrect.
Use professional mathematical formatting and structured Markdown:
1. Use **bold headings** for major steps.
2. Use LaTeX for all math and chemical formulas.
3. Use bullet points for clear logical deductions.

Output a strictly valid JSON object containing exactly the correct option and the new solution.
Format:
{
  "solution": "Markdown structured solution...",
  "correctOption": "A/B/C/D"
}

Ensure your response is ONLY the json object.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [{ text: prompt }],
      });

      const rawText = response.text || '';
      let result;
      try {
        result = JSON.parse(rawText);
      } catch {
        const jsonMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (jsonMatch) {
          result = JSON.parse(jsonMatch[1].trim());
        } else {
          const objMatch = rawText.match(/\{[\s\S]*\}/);
          if (objMatch) {
            result = JSON.parse(objMatch[0]);
          } else {
             throw new Error("Failed to extract JSON from response.");
          }
        }
      }

      newSolution = result.solution;
      newCorrectOption = result.correctOption;
    }

    // Update Question
    questions[questionIndex] = {
      ...targetQuestion,
      solution: newSolution || "*Solution generation failed*",
      correctOption: newCorrectOption || targetQuestion.correctOption
    };

    // 3. Save modified quiz
    await updateDoc(quizRef, {
      questions: JSON.parse(JSON.stringify(questions))
    });

    // 4. Update report status to resolved
    await updateDoc(reportRef, {
      status: 'resolved',
      resolvedAt: serverTimestamp()
    });

    return NextResponse.json({ success: true, updatedQuestion: questions[questionIndex] });

  } catch (error: any) {
    console.error('Error resolving report:', error);
    return NextResponse.json({ error: error.message || 'Failed to resolve report' }, { status: 500 });
  }
}
