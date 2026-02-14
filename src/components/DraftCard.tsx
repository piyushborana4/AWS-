'use client';

import { Draft } from '@/types';
import { formatDistanceToNow } from 'date-fns';

interface DraftCardProps {
  draft: Draft;
  onEdit: (draftId: string) => void;
  onDelete: (draftId: string) => void;
}

export function DraftCard({ draft, onEdit, onDelete }: DraftCardProps) {
  const previewLength = 150;
  const contentPreview = draft.content.length > previewLength
    ? draft.content.substring(0, previewLength) + '...'
    : draft.content;

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this draft?')) {
      onDelete(draft.id);
    }
  };

  return (
    <div
      onClick={() => onEdit(draft.id)}
      className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow cursor-pointer"
    >
      <div className="flex justify-between items-start mb-3">
        <div className="flex-1">
          <p className="text-gray-800 text-sm mb-2 line-clamp-3">
            {contentPreview || 'Empty draft'}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-gray-500">
        <div className="flex items-center space-x-4">
          <span>{draft.metadata.wordCount} words</span>
          {draft.tone && (
            <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded">
              {draft.tone}
            </span>
          )}
          {draft.hashtags.length > 0 && (
            <span>{draft.hashtags.length} hashtags</span>
          )}
          {draft.images.length > 0 && (
            <span>{draft.images.length} images</span>
          )}
        </div>
        <span>
          {formatDistanceToNow(draft.updatedAt, { addSuffix: true })}
        </span>
      </div>

      <div className="mt-4 flex justify-end space-x-2">
        <button
          onClick={handleDelete}
          className="px-3 py-1 text-sm text-red-600 hover:text-red-800 hover:bg-red-50 rounded"
        >
          Delete
        </button>
        <button
          onClick={() => onEdit(draft.id)}
          className="px-3 py-1 text-sm text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded"
        >
          Edit
        </button>
      </div>
    </div>
  );
}
