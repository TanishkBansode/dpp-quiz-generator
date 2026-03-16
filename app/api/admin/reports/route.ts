import { NextResponse } from 'next/server';
import { initFirebase } from '@/lib/firebase';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore/lite';

export const runtime = 'edge';

export async function GET(req: Request) {
  try {
    // Basic password check via headers for the API
    const authHeader = req.headers.get('Authorization');
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
    
    if (authHeader !== `Bearer ${adminPassword}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { db } = initFirebase();

    if (!db) {
      return NextResponse.json({ error: 'Firebase not initialized' }, { status: 500 });
    }

    const reportsRef = collection(db, 'reports');
    const q = query(reportsRef, orderBy('createdAt', 'desc'), limit(50));
    const snapshot = await getDocs(q);
    
    const reports = snapshot.docs.map(doc => {
      const data = doc.data();
      let createdAtStr = data.createdAt;
      
      if (data.createdAt && typeof data.createdAt.toDate === 'function') {
        createdAtStr = data.createdAt.toDate().toISOString();
      } else if (!data.createdAt) {
        createdAtStr = new Date().toISOString();
      }

      return {
        id: doc.id,
        ...data,
        createdAt: createdAtStr
      };
    });

    return NextResponse.json({ reports });

  } catch (error: any) {
    console.error('Error fetching reports:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch reports' }, { status: 500 });
  }
}
