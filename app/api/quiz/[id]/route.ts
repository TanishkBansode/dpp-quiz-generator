import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore/lite';

export const runtime = 'edge';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;

    if (!db) {
       return NextResponse.json({ error: 'Firebase is not initialized. Please configure your Firebase environment variables.' }, { status: 500 });
    }

    const docRef = doc(db, 'quizzes', id);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      const data = docSnap.data();
      if (data.createdAt?.toDate) {
        data.createdAt = data.createdAt.toDate().toISOString();
      }
      return NextResponse.json(data);
    }

    return NextResponse.json({ error: 'Quiz not found' }, { status: 404 });
  } catch (error: any) {
    console.error('Error fetching quiz:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
