import { NextRequest, NextResponse } from 'next/server';
import { platformConnectionService } from '@/services/platform-connection.service';
import { Platform } from '@/types';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ platform: string }> }
) {
  const { platform: platformParam } = await params;
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  const platform = platformParam as Platform;

  // Check for OAuth errors
  if (error) {
    return NextResponse.redirect(
      new URL(`/connections?error=${encodeURIComponent(error)}`, request.url)
    );
  }

  // Validate required parameters
  if (!code || !state) {
    return NextResponse.redirect(
      new URL('/connections?error=Missing OAuth parameters', request.url)
    );
  }

  try {
    // Get user ID from session storage (in a real app, this would be from server-side session)
    // For now, we'll redirect to a page that handles the callback client-side
    const callbackUrl = new URL('/connections/callback', request.url);
    callbackUrl.searchParams.set('platform', platform);
    callbackUrl.searchParams.set('code', code);
    callbackUrl.searchParams.set('state', state);

    return NextResponse.redirect(callbackUrl);
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'OAuth callback failed';
    return NextResponse.redirect(
      new URL(`/connections?error=${encodeURIComponent(errorMessage)}`, request.url)
    );
  }
}
