import type {Metadata} from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'DPP Papers',
  description: 'Daily Practice Problems — pick a paper and start solving.',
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
