import { NextResponse } from 'next/server';
import { initFirebase } from '@/lib/firebase';
import { collection, getDocs, orderBy, query } from 'firebase/firestore/lite';

export const runtime = 'edge';

export async function GET() {
  try {
    let quizzes: any[] = [];
    
    // Explicitly initialize inside the handler to catch any top-level-like crashes
    const { db } = initFirebase();

    if (!db) {
       console.error('Firebase DB is not initialized. Check your environment variables.');
       return NextResponse.json({ 
         error: 'Firebase is not initialized. Please configure your Firebase environment variables.',
         debug: { hasApiKey: !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY }
       }, { status: 500 });
    }

    const quizzesRef = collection(db, 'quizzes');
    const q = query(quizzesRef, orderBy('createdAt', 'desc'));
    
    let querySnapshot;
    try {
      querySnapshot = await getDocs(q);
    } catch (dbError: any) {
      console.error('Firestore query failed:', dbError);
      return NextResponse.json({ 
        error: 'Failed to query database', 
        message: dbError.message,
        code: dbError.code 
      }, { status: 500 });
    }
    
    quizzes = querySnapshot.docs.map(doc => {
      const data = doc.data();
      let createdAtStr = data.createdAt;
      
      // Handle Firestore Timestamp to ISO string conversion
      if (data.createdAt && typeof data.createdAt.toDate === 'function') {
        try {
          createdAtStr = data.createdAt.toDate().toISOString();
        } catch (e) {
          console.error('Error converting timestamp:', e);
          createdAtStr = new Date().toISOString();
        }
      } else if (!data.createdAt) {
        createdAtStr = new Date().toISOString();
      }
      
      return {
        id: doc.id,
        title: data.title || 'Untitled Quiz',
        questionCount: data.questions?.length || 0,
        createdAt: createdAtStr,
      };
    });
    
    return NextResponse.json(quizzes);

  } catch (error: any) {
    console.error('Fatal error in quizzes API:', error);
    // Return a structured JSON error instead of letting it crash to plain text 500
    return NextResponse.json({ 
      error: 'Internal Server Error', 
      message: error.message || 'An unexpected error occurred',
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    }, { status: 500 });
  }
}
