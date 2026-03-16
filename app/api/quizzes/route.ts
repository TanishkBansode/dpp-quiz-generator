import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, getDocs, orderBy, query } from 'firebase/firestore/lite';

export const runtime = 'edge';

export async function GET() {
  try {
    let quizzes: any[] = [];

    if (!db) {
       return NextResponse.json({ error: 'Firebase is not initialized. Please configure your Firebase environment variables.' }, { status: 500 });
    }

    const q = query(collection(db, 'quizzes'), orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);
    
    quizzes = querySnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        title: data.title || 'Untitled Quiz',
        questionCount: data.questions?.length || 0,
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : data.createdAt,
      };
    });
    
    return NextResponse.json(quizzes);

  } catch (error: any) {
    console.error('Error listing quizzes:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch quizzes' }, { status: 500 });
  }
}
