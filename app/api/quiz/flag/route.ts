import { NextResponse } from 'next/server';
import { initFirebase } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore/lite';

export const runtime = 'edge';

export async function POST(req: Request) {
  try {
    const { quizId, questionIndex, reason, questionText } = await req.json();

    if (!quizId || questionIndex === undefined) {
      return NextResponse.json({ error: 'Missing required report fields' }, { status: 400 });
    }

    const { db } = initFirebase();

    if (!db) {
       return NextResponse.json({ error: 'Firebase is not initialized.' }, { status: 500 });
    }

    await addDoc(collection(db, 'reports'), {
      quizId,
      questionIndex,
      questionText, // Helpful for quick debugging
      reason: reason || 'Incorrect question or solution',
      status: 'pending',
      createdAt: serverTimestamp(),
    });

    return NextResponse.json({ success: true });

  } catch (error: any) {
    console.error('Error flagging question:', error);
    return NextResponse.json({ error: error.message || 'Failed to flag question' }, { status: 500 });
  }
}
