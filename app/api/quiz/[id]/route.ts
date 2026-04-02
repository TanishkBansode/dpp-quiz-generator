import { NextResponse } from 'next/server';
import { initFirebase } from '@/lib/firebase';
import { doc, getDoc, updateDoc, deleteDoc, collection, query, where, getDocs } from 'firebase/firestore/lite';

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

      // Fetch pending reports for this quiz
      try {
        const reportsRef = collection(db, 'reports');
        const q = query(reportsRef, where('quizId', '==', id), where('status', '==', 'pending'));
        const reportsSnap = await getDocs(q);
        
        // Count reports per questionIndex
        const reportCounts: Record<number, number> = {};
        reportsSnap.forEach((reportDoc) => {
          const reportData = reportDoc.data();
          if (reportData.questionIndex !== undefined) {
             reportCounts[reportData.questionIndex] = (reportCounts[reportData.questionIndex] || 0) + 1;
          }
        });

        // Add pendingReportsCount to questions
        if (data.questions && Array.isArray(data.questions)) {
          data.questions = data.questions.map((q: any, idx: number) => ({
             ...q,
             pendingReportsCount: reportCounts[idx] || 0
          }));
        }
      } catch (err) {
        console.error("Error fetching reports count:", err);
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
    const { title, questions } = body;
    const { db } = initFirebase();

    if (!db) {
      return NextResponse.json({ error: 'Firebase is not initialized' }, { status: 500 });
    }

    if (title === undefined && questions === undefined) {
      return NextResponse.json({ error: 'Title or questions are required to update' }, { status: 400 });
    }

    const docRef = doc(db, 'quizzes', id);
    
    const updateData: any = {};
    if (title !== undefined) updateData.title = title;
    if (questions !== undefined) {
      // Ensure questions is a plain array of plain objects to avoid Firebase custom Object errors
      updateData.questions = JSON.parse(JSON.stringify(questions));
    }
    
    await updateDoc(docRef, updateData);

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
