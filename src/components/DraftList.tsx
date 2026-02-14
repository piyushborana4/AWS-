'use client';

import { useState, useEffect } from 'react';
import { Draft } from '@/types';
import { draftService } from '@/services/draft.service';
import { DraftCard } from './DraftCard';
import { subscribeToDrafts } from '@/utils/realtime-sync';

interface DraftListProps {
  userId: string;
  onEditDraft: (draftId: string) => void;
  onCreateNew: () => void;
}

export function DraftList({ userId, onEditDraft, onCreateNew }: DraftListProps) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadDrafts();

    // Subscribe to real-time updates
    const unsubscribe = subscribeToDrafts(userId, {
      onInsert: (draft) => {
        setDrafts(prev => [...prev, draft]);
      },
      onUpdate: (draft) => {
        setDrafts(prev => prev.map(d => d.id === draft.id ? draft : d));
      },
      onDelete: (draft) => {
        setDrafts(prev => prev.filter(d => d.id !== draft.id));
      },
    });

    return () => {
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const loadDrafts = async () => {
    try {
      setLoading(true);
      setError(null);
      const userDrafts = await draftService.getDrafts(userId);
      setDrafts(userDrafts);
    } catch (err) {
      console.error('Failed to load drafts:', err);
      setError('Failed to load drafts. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (draftId: string) => {
    try {
      await draftService.deleteDraft(draftId);
      setDrafts(drafts.filter(d => d.id !== draftId));
    } catch (err) {
      console.error('Failed to delete draft:', err);
      setError('Failed to delete draft. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-gray-600">Loading drafts...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-800">{error}</p>
        <button
          onClick={loadDrafts}
          className="mt-2 text-sm text-red-600 hover:text-red-800 underline"
        >
          Try again
        </button>
      </div>
    );
  }

  if (drafts.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600 mb-4">No drafts yet. Create your first draft!</p>
        <button
          onClick={onCreateNew}
          className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Create New Draft
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">
          Your Drafts ({drafts.length})
        </h2>
        <button
          onClick={onCreateNew}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          New Draft
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {drafts.map(draft => (
          <DraftCard
            key={draft.id}
            draft={draft}
            onEdit={onEditDraft}
            onDelete={handleDelete}
          />
        ))}
      </div>
    </div>
  );
}
