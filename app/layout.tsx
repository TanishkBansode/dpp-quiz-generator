import type {Metadata} from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'DPP Quiz Generator',
  description: 'AI-powered Daily Practice Problems Quiz Generator',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-slate-50 antialiased`} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
