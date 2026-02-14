'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PublishingPanel, PublishResult } from '@/components/PublishingPanel';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { draftService } from '@/services/draft.service';
import { supabase } from '@/lib/supabase-client';
import { Draft, Image } from '@/types';

/**
 * Publish Page
 * Allows users to publish content to multiple social media platforms
 */
export default function PublishPage() {
  return (
    <ProtectedRoute>
      <PublishPageContent />
    </ProtectedRoute>
  );
}

function PublishPageContent() {
  const router = useRouter();
  const [userId, setUserId] = useState<string>('');
  const [content, setContent] = useState<string>('');
  const [images, setImages] = useState<Image[]>([]);
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [selectedDraftId, setSelectedDraftId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [publishResults, setPublishResults] = useState<PublishResult[]>([]);

  useEffect(() => {
    loadUserAndDrafts();
  }, []);

  const loadUserAndDrafts = async () => {
    try {
      // Get current session to get user ID
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const currentUserId = session.user.id;
        setUserId(currentUserId);
        const userDrafts = await draftService.getDrafts(currentUserId);
        setDrafts(userDrafts);
      }
    } catch (error) {
      console.error('Failed to load user and drafts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDraftSelect = async (draftId: string) => {
    setSelectedDraftId(draftId);
    
    if (draftId) {
      try {
        const draft = await draftService.getDraft(draftId);
        setContent(draft.content);
        setImages(draft.images);
        setHashtags(draft.hashtags);
      } catch (error) {
        console.error('Failed to load draft:', error);
        alert('Failed to load draft');
      }
    } else {
      setContent('');
      setImages([]);
      setHashtags([]);
    }
  };

  const handlePublishComplete = (results: PublishResult[]) => {
    setPublishResults(results);
    
    const successCount = results.filter(r => r.success).length;
    const failureCount = results.filter(r => !r.success).length;

    if (successCount > 0 && failureCount === 0) {
      alert(`Successfully published to ${successCount} platform${successCount !== 1 ? 's' : ''}!`);
    } else if (successCount > 0 && failureCount > 0) {
      alert(`Published to ${successCount} platform${successCount !== 1 ? 's' : ''}, but ${failureCount} failed. Check the status below.`);
    } else {
      alert('All publishing attempts failed. Please check the errors below.');
    }
  };

  const handlePublishError = (error: Error) => {
    console.error('Publishing error:', error);
  };

  if (loading) {
    return (
      <div className="publish-page">
        <div className="loading">Loading...</div>
      </div>
    );
  }

  return (
    <div className="publish-page">
      <div className="header">
        <h1>Publish Content</h1>
        <button className="back-button" onClick={() => router.push('/dashboard')}>
          ← Back to Dashboard
        </button>
      </div>

      <div className="content-section">
        <h2>Content to Publish</h2>

        {/* Draft Selection */}
        <div className="draft-selection">
          <label htmlFor="draft-select">Load from Draft:</label>
          <select
            id="draft-select"
            value={selectedDraftId}
            onChange={(e) => handleDraftSelect(e.target.value)}
          >
            <option value="">-- Select a draft --</option>
            {drafts.map(draft => (
              <option key={draft.id} value={draft.id}>
                {draft.content.substring(0, 50)}{draft.content.length > 50 ? '...' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Content Editor */}
        <div className="content-editor">
          <label htmlFor="content-textarea">Content:</label>
          <textarea
            id="content-textarea"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Enter your content here..."
            rows={8}
          />
        </div>

        {/* Hashtags */}
        <div className="hashtags-section">
          <label>Hashtags:</label>
          <div className="hashtags-list">
            {hashtags.length > 0 ? (
              hashtags.map((tag, idx) => (
                <span key={idx} className="hashtag">
                  #{tag}
                </span>
              ))
            ) : (
              <span className="no-hashtags">No hashtags</span>
            )}
          </div>
        </div>

        {/* Images */}
        <div className="images-section">
          <label>Images:</label>
          <div className="images-list">
            {images.length > 0 ? (
              images.map((image, idx) => (
                <div key={idx} className="image-preview">
                  <img src={image.thumbnailUrl} alt={`Image ${idx + 1}`} />
                </div>
              ))
            ) : (
              <span className="no-images">No images</span>
            )}
          </div>
        </div>
      </div>

      {/* Publishing Panel */}
      {userId && (
        <PublishingPanel
          content={content}
          images={images}
          hashtags={hashtags}
          userId={userId}
          onPublishComplete={handlePublishComplete}
          onPublishError={handlePublishError}
        />
      )}

      {/* Publish Results */}
      {publishResults.length > 0 && (
        <div className="publish-results">
          <h2>Publishing Results</h2>
          <div className="results-list">
            {publishResults.map((result, idx) => (
              <div key={idx} className={`result-item ${result.success ? 'success' : 'error'}`}>
                <span className="platform">{result.platform}</span>
                {result.success ? (
                  <>
                    <span className="status">✓ Success</span>
                    {result.url && (
                      <a href={result.url} target="_blank" rel="noopener noreferrer">
                        View Post
                      </a>
                    )}
                  </>
                ) : (
                  <>
                    <span className="status">✗ Failed</span>
                    <span className="error-message">{result.error}</span>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <style jsx>{`
        .publish-page {
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
        }

        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 30px;
        }

        h1 {
          margin: 0;
          font-size: 32px;
          font-weight: 600;
        }

        h2 {
          margin: 0 0 20px 0;
          font-size: 24px;
          font-weight: 500;
        }

        .back-button {
          padding: 8px 16px;
          background: #f5f5f5;
          border: 1px solid #e0e0e0;
          border-radius: 6px;
          cursor: pointer;
          font-size: 14px;
        }

        .back-button:hover {
          background: #e0e0e0;
        }

        .loading {
          text-align: center;
          padding: 40px;
          color: #666;
        }

        .content-section {
          background: white;
          padding: 20px;
          border-radius: 8px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
          margin-bottom: 30px;
        }

        .draft-selection {
          margin-bottom: 20px;
        }

        .draft-selection label {
          display: block;
          margin-bottom: 8px;
          font-weight: 500;
        }

        .draft-selection select {
          width: 100%;
          padding: 10px;
          border: 1px solid #e0e0e0;
          border-radius: 6px;
          font-size: 14px;
        }

        .content-editor {
          margin-bottom: 20px;
        }

        .content-editor label {
          display: block;
          margin-bottom: 8px;
          font-weight: 500;
        }

        .content-editor textarea {
          width: 100%;
          padding: 10px;
          border: 1px solid #e0e0e0;
          border-radius: 6px;
          font-size: 14px;
          font-family: inherit;
          resize: vertical;
        }

        .hashtags-section,
        .images-section {
          margin-bottom: 20px;
        }

        .hashtags-section label,
        .images-section label {
          display: block;
          margin-bottom: 8px;
          font-weight: 500;
        }

        .hashtags-list {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .hashtag {
          padding: 4px 12px;
          background: #e3f2fd;
          color: #1976d2;
          border-radius: 16px;
          font-size: 14px;
        }

        .no-hashtags,
        .no-images {
          color: #999;
          font-style: italic;
        }

        .images-list {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }

        .image-preview {
          width: 100px;
          height: 100px;
          border-radius: 8px;
          overflow: hidden;
          border: 1px solid #e0e0e0;
        }

        .image-preview img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .publish-results {
          background: white;
          padding: 20px;
          border-radius: 8px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
          margin-top: 30px;
        }

        .results-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .result-item {
          display: flex;
          align-items: center;
          gap: 15px;
          padding: 15px;
          border-radius: 6px;
          border-left: 4px solid;
        }

        .result-item.success {
          background: #e8f5e9;
          border-left-color: #4caf50;
        }

        .result-item.error {
          background: #ffebee;
          border-left-color: #f44336;
        }

        .result-item .platform {
          font-weight: 500;
          text-transform: capitalize;
        }

        .result-item .status {
          flex: 1;
        }

        .result-item a {
          color: #1da1f2;
          text-decoration: none;
        }

        .result-item a:hover {
          text-decoration: underline;
        }

        .error-message {
          color: #c62828;
          font-size: 14px;
        }
      `}</style>
    </div>
  );
}
