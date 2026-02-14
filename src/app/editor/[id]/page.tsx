'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { TextEditor } from '@/components/TextEditor';
import { draftService, DraftContent } from '@/services/draft.service';
import { supabase } from '@/lib/supabase-client';
import { Draft, Tone, Image as ImageType } from '@/types';
import { executeWithQueue } from '@/utils/network-queue';
import { ConflictResolutionModal } from '@/components/ConflictResolutionModal';
import { DataConflict } from '@/utils/conflict-resolution';

function EditorContent() {
  const router = useRouter();
  const params = useParams();
  const draftId = params.id as string;
  const isNewDraft = draftId === 'new';

  const [userId, setUserId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [content, setContent] = useState('');
  const [tone, setTone] = useState<Tone | undefined>(undefined);
  const [images, setImages] = useState<ImageType[]>([]);
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [conflicts, setConflicts] = useState<DataConflict[]>([]);
  const [showConflictModal, setShowConflictModal] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          router.push('/login');
          return;
        }
        setUserId(user.id);

        if (!isNewDraft) {
          const draftData = await draftService.getDraft(draftId);
          setDraft(draftData);
          setContent(draftData.content);
          setTone(draftData.tone);
          setImages(draftData.images || []);
          setHashtags(draftData.hashtags || []);
        }
      } catch (err) {
        console.error('Failed to load draft:', err);
        setError('Failed to load draft');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [draftId, isNewDraft, router]);

  const handleSave = useCallback(async () => {
    if (!userId) return;

    try {
      setSaving(true);
      setError(null);

      const draftContent: DraftContent = {
        content,
        tone,
        hashtags,
        images,
      };

      // Use network queue for automatic retry on network errors
      await executeWithQueue(async () => {
        if (isNewDraft) {
          const newDraft = await draftService.createDraft(userId, draftContent);
          setDraft(newDraft);
          setLastSaved(new Date());
          // Update URL without navigation
          window.history.replaceState(null, '', `/editor/${newDraft.id}`);
        } else if (draft) {
          // Check for conflicts before updating
          const result = await draftService.updateDraftWithConflictDetection(
            draftId,
            draft,
            draftContent
          );

          if (result.conflicts && result.conflicts.length > 0) {
            // Show conflict resolution modal
            setConflicts(result.conflicts);
            setShowConflictModal(true);
          } else if (result.draft) {
            setDraft(result.draft);
            setLastSaved(new Date());
          }
        }
      });
    } catch (err: any) {
      console.error('Failed to save draft:', err);
      // Check if it's a queued operation
      if (err.message?.includes('queued')) {
        setError('Changes queued. Will sync when connection is restored.');
      } else {
        setError('Failed to save draft');
      }
    } finally {
      setSaving(false);
    }
  }, [userId, content, tone, hashtags, images, isNewDraft, draftId, draft]);

  const handleResolveConflicts = useCallback(async (resolutions: Map<string, any>) => {
    if (!userId || !draft) return;

    try {
      setSaving(true);
      setError(null);

      // Apply resolutions to draft content
      const resolvedContent: DraftContent = {
        content: resolutions.get('content') ?? content,
        tone: resolutions.get('tone') ?? tone,
        hashtags: resolutions.get('hashtags') ?? hashtags,
        images: resolutions.get('images') ?? images,
      };

      // Update with resolved content
      const updated = await draftService.updateDraft(draftId, resolvedContent);
      setDraft(updated);
      setContent(updated.content);
      setTone(updated.tone);
      setHashtags(updated.hashtags || []);
      setImages(updated.images || []);
      setLastSaved(new Date());
      setShowConflictModal(false);
      setConflicts([]);
    } catch (err) {
      console.error('Failed to resolve conflicts:', err);
      setError('Failed to resolve conflicts');
    } finally {
      setSaving(false);
    }
  }, [userId, draft, draftId, content, tone, hashtags, images]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <h1 className="text-xl font-bold text-gray-900">AI Content Studio</h1>
            <div className="flex items-center space-x-4">
              <Link
                href="/dashboard"
                className="text-gray-700 hover:text-gray-900"
              >
                Dashboard
              </Link>
              <Link
                href="/drafts"
                className="text-gray-700 hover:text-gray-900"
              >
                Drafts
              </Link>
              {lastSaved && (
                <span className="text-sm text-gray-500">
                  Saved {lastSaved.toLocaleTimeString()}
                </span>
              )}
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:bg-gray-400"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        <TextEditor
          content={content}
          onChange={setContent}
          tone={tone}
          onToneChange={setTone}
          images={images}
          onImagesChange={setImages}
          hashtags={hashtags}
          onHashtagsChange={setHashtags}
          autoSave={handleSave}
          autoSaveInterval={30000}
        />

        {/* Conflict Resolution Modal */}
        {showConflictModal && conflicts.length > 0 && (
          <ConflictResolutionModal
            conflicts={conflicts}
            onResolve={handleResolveConflicts}
            onCancel={() => {
              setShowConflictModal(false);
              setConflicts([]);
            }}
            entityType="draft"
          />
        )}
      </main>
    </div>
  );
}

export default function EditorPage() {
  return (
    <ProtectedRoute>
      <EditorContent />
    </ProtectedRoute>
  );
}
