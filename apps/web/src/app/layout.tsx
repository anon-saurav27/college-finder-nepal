import type { Metadata } from 'next';
import { CollegeLibrary } from '@/components/CollegeLibrary';
import { OfflineSupport } from '@/components/OfflineSupport';
import './globals.css';
import { AppProvider } from '@/components/AppProvider';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { CompareBar } from '@/components/CompareBar';

export const viewport = { themeColor: '#1D4ED8' };
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: 'EduPool | Find colleges and courses in Nepal',
  description: 'Explore colleges by location and affiliation, compare programs and track admission opportunities in Nepal.',
  applicationName: 'EduPool',
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col font-sans">
        <AppProvider>
          <CollegeLibrary>
            <OfflineSupport />
            <a className="skip-link" href="#main">Skip to content</a>
            <Navbar />
            <main id="main" className="flex-1 min-w-0">{children}</main>
            <Footer />
            <CompareBar />
          </CollegeLibrary>
        </AppProvider>
      </body>
    </html>
  );
}

