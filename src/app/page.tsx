'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import Link from 'next/link';

export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) {
      router.push('/dashboard');
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center">
        <div className="text-lg">Loading...</div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4 sm:p-8 md:p-16 lg:p-24 bg-gray-50">
      <div className="text-center space-y-4 sm:space-y-6 max-w-4xl mx-auto">
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900">
          AI-Powered Content Studio
        </h1>
        <p className="text-base sm:text-lg md:text-xl text-gray-600 max-w-2xl mx-auto px-4">
          Create, schedule, and publish content across multiple platforms with AI assistance
        </p>
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center mt-6 sm:mt-8 px-4">
          <Link
            href="/signup"
            className="px-6 py-3 text-white bg-blue-600 rounded-md hover:bg-blue-700 font-medium transition-colors touch-manipulation"
          >
            Get Started
          </Link>
          <Link
            href="/login"
            className="px-6 py-3 text-blue-600 border border-blue-600 rounded-md hover:bg-blue-50 font-medium transition-colors touch-manipulation"
          >
            Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}
