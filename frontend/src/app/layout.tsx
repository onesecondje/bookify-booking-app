import type { Metadata } from 'next';
import { AppTheme } from './app-theme';
import './globals.css';
import type { AppLayoutProps } from './types/layout.types';

export const metadata: Metadata = {
  title: 'Services | Bookify',
  description: 'Explore available services and appointment durations with Bookify.',
};

export default function RootLayout({ children }: AppLayoutProps) {
  return (
    <html lang="en">
      <body>
        <AppTheme>{children}</AppTheme>
      </body>
    </html>
  );
}
