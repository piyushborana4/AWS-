import type { Metadata } from 'next'
import './globals.css'
import { AuthProvider } from '@/components/AuthProvider'
import { OfflineIndicator } from '@/components/OfflineIndicator'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { ErrorProvider } from '@/components/ErrorProvider'
import { FeedbackProvider } from '@/components/FeedbackProvider'
import { Navigation } from '@/components/Navigation'
import { SkipToContent } from '@/components/SkipToContent'
import { ServiceWorkerRegistration } from '@/components/ServiceWorkerRegistration'

export const metadata: Metadata = {
  title: 'AI-Powered Content Studio',
  description: 'Create, schedule, and publish content across multiple platforms with AI assistance',
  manifest: '/manifest.json',
  themeColor: '#667eea',
  viewport: {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 5,
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        <ErrorBoundary>
          <AuthProvider>
            <ErrorProvider>
              <FeedbackProvider>
                <SkipToContent />
                <Navigation />
                <main id="main-content" className="min-h-screen bg-gray-50">
                  {children}
                </main>
                <OfflineIndicator />
                <ServiceWorkerRegistration />
              </FeedbackProvider>
            </ErrorProvider>
          </AuthProvider>
        </ErrorBoundary>
      </body>
    </html>
  )
}
