import { NextResponse } from 'next/server';
import { initFirebase } from '@/lib/firebase';
import { doc, getDoc, updateDoc, deleteDoc } from 'firebase/firestore/lite';

export const runtime = 'edge';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { db } = initFirebase();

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

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { title } = body;
    const { db } = initFirebase();

    if (!db) {
      return NextResponse.json({ error: 'Firebase is not initialized' }, { status: 500 });
    }

    if (!title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    const docRef = doc(db, 'quizzes', id);
    await updateDoc(docRef, { title });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error updating quiz:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { db } = initFirebase();

    if (!db) {
      return NextResponse.json({ error: 'Firebase is not initialized' }, { status: 500 });
    }

    const docRef = doc(db, 'quizzes', id);
    await deleteDoc(docRef);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting quiz:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
