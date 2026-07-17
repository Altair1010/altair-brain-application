import type { Metadata } from 'next';
import { Inter, Source_Serif_4, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

// §F typography: Inter (UI) · Source Serif 4 (nội dung editor) · JetBrains Mono (code).
const inter = Inter({
  variable: '--font-sans',
  subsets: ['latin', 'vietnamese'],
});

const sourceSerif = Source_Serif_4({
  variable: '--font-serif',
  subsets: ['latin', 'vietnamese'],
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-mono',
  subsets: ['latin', 'vietnamese'],
});

export const metadata: Metadata = {
  title: 'Altair',
  description: 'Second brain: một ô nhập, một thư viện.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`dark ${inter.variable} ${sourceSerif.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
