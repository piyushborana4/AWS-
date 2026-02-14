'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Tone, Style, Image as ImageType } from '@/types';
import { ContentGenerationService } from '@/services/content-generation.service';
import { TranscriptionService } from '@/services/transcription.service';
import { ImageService, ImageResult } from '@/services/image.service';
import { NLPService } from '@/services/nlp.service';

interface TextEditorProps {
  content: string;
  onChange: (content: string) => void;
  tone?: Tone;
  onToneChange?: (tone: Tone | undefined) => void;
  images: ImageType[];
  onImagesChange?: (images: ImageType[]) => void;
  hashtags: string[];
  onHashtagsChange?: (hashtags: string[]) => void;
  autoSave?: () => void;
  autoSaveInterval?: number;
}

interface AISuggestion {
  id: string;
  text: string;
  type: 'tone' | 'style' | 'general';
}

export function TextEditor({
  content,
  onChange,
  tone,
  onToneChange,
  images = [],
  onImagesChange,
  hashtags = [],
  onHashtagsChange,
  autoSave,
  autoSaveInterval = 30000,
}: TextEditorProps) {
  const [aiSuggestions, setAiSuggestions] = useState<AISuggestion[]>([]);
  const [selectedStyle, setSelectedStyle] = useState<Style | undefined>();
  const [isGenerating, setIsGenerating] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSearchingImages, setIsSearchingImages] = useState(false);
  const [isGeneratingHashtags, setIsGeneratingHashtags] = useState(false);
  const [imageSearchQuery, setImageSearchQuery] = useState('');
  const [imageResults, setImageResults] = useState<ImageResult[]>([]);
  const [showImageSearch, setShowImageSearch] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Services
  const contentGenService = useRef<ContentGenerationService | null>(null);
  const transcriptionService = useRef<TranscriptionService | null>(null);
  const imageService = useRef<ImageService | null>(null);
  const nlpService = useRef<NLPService | null>(null);

  // Initialize services
  useEffect(() => {
    try {
      contentGenService.current = new ContentGenerationService();
      transcriptionService.current = new TranscriptionService();
      imageService.current = new ImageService();
      nlpService.current = new NLPService();
    } catch (err) {
      console.error('Failed to initialize services:', err);
    }
  }, []);

  // Auto-save functionality
  useEffect(() => {
    if (!autoSave) return;

    // Clear existing timer
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    // Set new timer
    autoSaveTimerRef.current = setTimeout(() => {
      autoSave();
    }, autoSaveInterval);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [content, tone, images, hashtags, autoSave, autoSaveInterval]);

  // Generate content with AI
  const handleGenerateContent = async () => {
    if (!prompt.trim() || !contentGenService.current) return;

    try {
      setIsGenerating(true);
      setError(null);

      const generated = await contentGenService.current.generateContent(prompt, {
        tone,
        maxLength: 1000,
      });

      onChange(content + (content ? '\n\n' : '') + generated);
      setPrompt('');
    } catch (err) {
      console.error('Failed to generate content:', err);
      setError('Failed to generate content. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Transform tone
  const handleTransformTone = async (newTone: Tone) => {
    if (!content.trim() || !contentGenService.current) return;

    try {
      setIsGenerating(true);
      setError(null);

      const transformed = await contentGenService.current.transformTone(content, newTone);
      
      // Add as suggestion
      const suggestion: AISuggestion = {
        id: Date.now().toString(),
        text: transformed,
        type: 'tone',
      };
      setAiSuggestions([...aiSuggestions, suggestion]);
    } catch (err) {
      console.error('Failed to transform tone:', err);
      setError('Failed to transform tone. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Transform style
  const handleTransformStyle = async (style: Style) => {
    if (!content.trim() || !contentGenService.current) return;

    try {
      setIsGenerating(true);
      setError(null);

      const transformed = await contentGenService.current.transformStyle(content, style);
      
      // Add as suggestion
      const suggestion: AISuggestion = {
        id: Date.now().toString(),
        text: transformed,
        type: 'style',
      };
      setAiSuggestions([...aiSuggestions, suggestion]);
    } catch (err) {
      console.error('Failed to transform style:', err);
      setError('Failed to transform style. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Accept suggestion
  const handleAcceptSuggestion = (suggestionId: string) => {
    const suggestion = aiSuggestions.find(s => s.id === suggestionId);
    if (suggestion) {
      onChange(suggestion.text);
      setAiSuggestions(aiSuggestions.filter(s => s.id !== suggestionId));
    }
  };

  // Reject suggestion
  const handleRejectSuggestion = (suggestionId: string) => {
    setAiSuggestions(aiSuggestions.filter(s => s.id !== suggestionId));
  };

  // Transcribe voice
  const handleVoiceUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !transcriptionService.current) return;

    try {
      setIsTranscribing(true);
      setError(null);

      const transcribed = await transcriptionService.current.transcribe(file);
      onChange(content + (content ? '\n\n' : '') + transcribed);
    } catch (err) {
      console.error('Failed to transcribe audio:', err);
      setError('Failed to transcribe audio. Please try again.');
    } finally {
      setIsTranscribing(false);
    }
  };

  // Search images
  const handleImageSearch = async () => {
    if (!imageSearchQuery.trim() || !imageService.current) return;

    try {
      setIsSearchingImages(true);
      setError(null);

      const results = await imageService.current.searchImages(imageSearchQuery, 1, 12);
      setImageResults(results);
    } catch (err) {
      console.error('Failed to search images:', err);
      setError('Failed to search images. Please try again.');
    } finally {
      setIsSearchingImages(false);
    }
  };

  // Select image
  const handleSelectImage = async (image: ImageResult) => {
    if (!imageService.current || !onImagesChange) return;

    try {
      // Track download as required by Unsplash
      await imageService.current.trackDownload(image.downloadLocation);

      // Add to images
      const newImage: ImageType = {
        id: image.id,
        url: image.url,
        thumbnailUrl: image.thumbnailUrl,
        width: image.width,
        height: image.height,
        attribution: image.attribution,
        source: image.source,
      };

      onImagesChange([...images, newImage]);
      setShowImageSearch(false);
      setImageSearchQuery('');
      setImageResults([]);
    } catch (err) {
      console.error('Failed to select image:', err);
      setError('Failed to select image. Please try again.');
    }
  };

  // Remove image
  const handleRemoveImage = (imageId: string) => {
    if (!onImagesChange) return;
    onImagesChange(images.filter(img => img.id !== imageId));
  };

  // Generate hashtags
  const handleGenerateHashtags = async () => {
    if (!content.trim() || !nlpService.current || !onHashtagsChange) return;

    try {
      setIsGeneratingHashtags(true);
      setError(null);

      const generated = await nlpService.current.generateHashtags(content, 10);
      onHashtagsChange(generated);
    } catch (err) {
      console.error('Failed to generate hashtags:', err);
      setError('Failed to generate hashtags. Please try again.');
    } finally {
      setIsGeneratingHashtags(false);
    }
  };

  const wordCount = content.split(/\s+/).filter(w => w.length > 0).length;
  const charCount = content.length;

  return (
    <div className="space-y-6">
      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800 text-sm">{error}</p>
        </div>
      )}

      {/* AI Content Generation */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <h3 className="text-sm font-medium text-gray-900 mb-3">AI Content Generation</h3>
        <div className="flex gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Enter a prompt to generate content..."
            className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            onKeyPress={(e) => e.key === 'Enter' && handleGenerateContent()}
          />
          <button
            onClick={handleGenerateContent}
            disabled={isGenerating || !prompt.trim()}
            className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:bg-gray-400"
          >
            {isGenerating ? 'Generating...' : 'Generate'}
          </button>
        </div>
      </div>

      {/* Tone and Style Controls */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <h3 className="text-sm font-medium text-gray-900 mb-3">Tone & Style</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-2">
              Tone
            </label>
            <select
              value={tone || ''}
              onChange={(e) => {
                const newTone = e.target.value as Tone || undefined;
                onToneChange?.(newTone);
                if (newTone && content.trim()) {
                  handleTransformTone(newTone);
                }
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select tone...</option>
              <option value="professional">Professional</option>
              <option value="casual">Casual</option>
              <option value="humorous">Humorous</option>
              <option value="formal">Formal</option>
              <option value="friendly">Friendly</option>
              <option value="inspirational">Inspirational</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-2">
              Style Transform
            </label>
            <select
              value={selectedStyle || ''}
              onChange={(e) => {
                const style = e.target.value as Style;
                setSelectedStyle(style || undefined);
                if (style && content.trim()) {
                  handleTransformStyle(style);
                }
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Transform style...</option>
              <option value="concise">Concise</option>
              <option value="detailed">Detailed</option>
              <option value="storytelling">Storytelling</option>
              <option value="listicle">Listicle</option>
              <option value="question">Question</option>
            </select>
          </div>
        </div>
      </div>

      {/* AI Suggestions */}
      {aiSuggestions.length > 0 && (
        <div className="bg-blue-50 rounded-lg border border-blue-200 p-4">
          <h3 className="text-sm font-medium text-gray-900 mb-3">AI Suggestions</h3>
          <div className="space-y-3">
            {aiSuggestions.map((suggestion) => (
              <div key={suggestion.id} className="bg-white rounded-md p-3 border border-gray-200">
                <p className="text-sm text-gray-700 mb-2 whitespace-pre-wrap">{suggestion.text}</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleAcceptSuggestion(suggestion.id)}
                    className="px-3 py-1 text-xs text-white bg-green-600 rounded hover:bg-green-700"
                  >
                    Accept
                  </button>
                  <button
                    onClick={() => handleRejectSuggestion(suggestion.id)}
                    className="px-3 py-1 text-xs text-gray-700 bg-gray-200 rounded hover:bg-gray-300"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Content Editor */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <label className="block text-sm font-medium text-gray-900 mb-2">
          Content
        </label>
        <textarea
          value={content}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Start writing your content..."
          rows={15}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
        />
        <div className="flex justify-between items-center mt-2 text-xs text-gray-600">
          <span>{wordCount} words</span>
          <span>{charCount} characters</span>
        </div>
      </div>

      {/* Voice Transcription */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <h3 className="text-sm font-medium text-gray-900 mb-3">Voice Transcription</h3>
        <div className="flex items-center gap-2">
          <input
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.webm"
            onChange={handleVoiceUpload}
            disabled={isTranscribing}
            className="text-sm"
          />
          {isTranscribing && <span className="text-sm text-gray-600">Transcribing...</span>}
        </div>
      </div>

      {/* Image Search and Selection */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <h3 className="text-sm font-medium text-gray-900 mb-3">Images</h3>
        
        {/* Selected Images */}
        {images.length > 0 && (
          <div className="mb-4 grid grid-cols-3 gap-2">
            {images.map((image) => (
              <div key={image.id} className="relative group">
                <img
                  src={image.thumbnailUrl}
                  alt=""
                  className="w-full h-24 object-cover rounded"
                />
                <button
                  onClick={() => handleRemoveImage(image.id)}
                  className="absolute top-1 right-1 p-1 bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                <div className="text-xs text-gray-600 mt-1">
                  Photo by {image.attribution.photographerName}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Image Search */}
        {!showImageSearch ? (
          <button
            onClick={() => setShowImageSearch(true)}
            className="px-4 py-2 text-sm text-blue-600 border border-blue-600 rounded-md hover:bg-blue-50"
          >
            Search Images
          </button>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={imageSearchQuery}
                onChange={(e) => setImageSearchQuery(e.target.value)}
                placeholder="Search for images..."
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                onKeyPress={(e) => e.key === 'Enter' && handleImageSearch()}
              />
              <button
                onClick={handleImageSearch}
                disabled={isSearchingImages || !imageSearchQuery.trim()}
                className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:bg-gray-400"
              >
                {isSearchingImages ? 'Searching...' : 'Search'}
              </button>
              <button
                onClick={() => {
                  setShowImageSearch(false);
                  setImageSearchQuery('');
                  setImageResults([]);
                }}
                className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>

            {/* Image Results */}
            {imageResults.length > 0 && (
              <div className="grid grid-cols-3 gap-2 max-h-64 overflow-y-auto">
                {imageResults.map((image) => (
                  <div
                    key={image.id}
                    onClick={() => handleSelectImage(image)}
                    className="cursor-pointer hover:opacity-75 transition-opacity"
                  >
                    <img
                      src={image.thumbnailUrl}
                      alt=""
                      className="w-full h-24 object-cover rounded"
                    />
                    <div className="text-xs text-gray-600 mt-1">
                      {image.attribution.photographerName}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Hashtag Generation */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <h3 className="text-sm font-medium text-gray-900 mb-3">Hashtags</h3>
        
        {hashtags.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {hashtags.map((tag, index) => (
              <span
                key={index}
                className="px-2 py-1 text-sm bg-blue-100 text-blue-800 rounded"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        <button
          onClick={handleGenerateHashtags}
          disabled={isGeneratingHashtags || !content.trim()}
          className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:bg-gray-400"
        >
          {isGeneratingHashtags ? 'Generating...' : 'Generate Hashtags'}
        </button>
      </div>
    </div>
  );
}
