import { NextResponse } from 'next/server';
import { initFirebase } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore/lite';

export const runtime = 'edge';

export async function POST(req: Request) {
  try {
    const { title, questions } = await req.json();

    if (!questions || !Array.isArray(questions)) {
      return NextResponse.json({ error: 'Invalid questions data' }, { status: 400 });
    }

    const { db } = initFirebase();

    if (!db) {
       return NextResponse.json({ error: 'Firebase is not initialized. Please configure your Firebase environment variables.' }, { status: 500 });
    }

    // Ensure questions is a plain array of plain objects
    // This fixes "Unsupported field value: a custom Object object" errors in some environments
    const sanitizedQuestions = JSON.parse(JSON.stringify(questions));

    const docRef = await addDoc(collection(db, 'quizzes'), {
      title: title || 'Untitled Quiz',
      questions: sanitizedQuestions,
      createdAt: serverTimestamp(),
    });

    return NextResponse.json({ success: true, quizId: docRef.id });

  } catch (error: any) {
    console.error('Error saving quiz:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
