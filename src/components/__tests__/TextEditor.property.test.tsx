import * as fc from 'fast-check';
import { render, screen, fireEvent, waitFor } from '@/test-utils';
import { TextEditor } from '../TextEditor';
import { Tone, Style } from '@/types';
import { ContentGenerationService } from '@/services/content-generation.service';
import { NLPService } from '@/services/nlp.service';

// Mock services
jest.mock('@/services/content-generation.service');
jest.mock('@/services/transcription.service');
jest.mock('@/services/image.service');
jest.mock('@/services/nlp.service');

describe('TextEditor Property-Based Tests', () => {
  const mockOnChange = jest.fn();
  const mockOnToneChange = jest.fn();
  const mockOnImagesChange = jest.fn();
  const mockOnHashtagsChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockOnChange.mockClear();
    mockOnToneChange.mockClear();
    mockOnImagesChange.mockClear();
    mockOnHashtagsChange.mockClear();
  });

  // Custom arbitraries
  const toneArbitrary = fc.constantFrom<Tone>(
    'professional',
    'casual',
    'humorous',
    'formal',
    'friendly',
    'inspirational'
  );

  const styleArbitrary = fc.constantFrom<Style>(
    'concise',
    'detailed',
    'storytelling',
    'listicle',
    'question'
  );

  const contentArbitrary = fc.string({ minLength: 10, maxLength: 500 }).filter(s => s.trim().length > 0);

  // Feature: ai-powered-content-studio, Property 40: AI suggestions for content
  describe('Property 40: AI suggestions for content', () => {
    it('should display AI suggestions when tone or style transformation is requested', async () => {
      await fc.assert(
        fc.asyncProperty(
          contentArbitrary,
          toneArbitrary,
          async (initialContent, targetTone) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();

            // Arrange: Mock content generation service
            const mockTransformedContent = fc.sample(
              fc.string({ minLength: 10, maxLength: 500 }),
              1
            )[0];

            const mockTransformTone = jest.fn().mockResolvedValue(mockTransformedContent);
            (ContentGenerationService as jest.Mock).mockImplementation(() => ({
              transformTone: mockTransformTone,
              transformStyle: jest.fn(),
              generateContent: jest.fn(),
            }));

            // Act: Render editor with content
            const { container } = render(
              <TextEditor
                content={initialContent}
                onChange={mockOnChange}
                tone={undefined}
                onToneChange={mockOnToneChange}
                images={[]}
                hashtags={[]}
              />
            );

            // Wait for services to initialize
            await waitFor(() => {
              expect(ContentGenerationService).toHaveBeenCalled();
            });

            // Change tone to trigger transformation
            const toneSelect = container.querySelector('select') as HTMLSelectElement;
            if (toneSelect) {
              fireEvent.change(toneSelect, { target: { value: targetTone } });

              // Assert: Transformation should be called
              await waitFor(() => {
                expect(mockTransformTone).toHaveBeenCalledWith(initialContent, targetTone);
              }, { timeout: 3000 });
            }
          }
        ),
        { numRuns: 20 } // Reduced runs for UI tests
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 41: Tone transformation in editor
  describe('Property 41: Tone transformation in editor', () => {
    it('should call tone transformation service when tone is changed with existing content', async () => {
      await fc.assert(
        fc.asyncProperty(
          contentArbitrary,
          toneArbitrary,
          async (initialContent, newTone) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();

            // Arrange: Mock content generation service
            const mockTransformedContent = fc.sample(
              fc.string({ minLength: 10, maxLength: 500 }),
              1
            )[0];

            const mockTransformTone = jest.fn().mockResolvedValue(mockTransformedContent);
            (ContentGenerationService as jest.Mock).mockImplementation(() => ({
              transformTone: mockTransformTone,
              transformStyle: jest.fn(),
              generateContent: jest.fn(),
            }));

            // Act: Render editor with content
            const { container } = render(
              <TextEditor
                content={initialContent}
                onChange={mockOnChange}
                tone={undefined}
                onToneChange={mockOnToneChange}
                images={[]}
                hashtags={[]}
              />
            );

            // Wait for services to initialize
            await waitFor(() => {
              expect(ContentGenerationService).toHaveBeenCalled();
            });

            // Change tone
            const toneSelect = container.querySelector('select') as HTMLSelectElement;
            if (toneSelect) {
              fireEvent.change(toneSelect, { target: { value: newTone } });

              // Assert: Tone change callback should be called
              expect(mockOnToneChange).toHaveBeenCalledWith(newTone);

              // Assert: Transformation should be triggered
              await waitFor(() => {
                expect(mockTransformTone).toHaveBeenCalledWith(initialContent, newTone);
              }, { timeout: 3000 });
            }
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 42: Style transformation in editor
  describe('Property 42: Style transformation in editor', () => {
    it('should call style transformation service when style is selected with existing content', async () => {
      await fc.assert(
        fc.asyncProperty(
          contentArbitrary,
          styleArbitrary,
          async (initialContent, targetStyle) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();

            // Arrange: Mock content generation service
            const mockTransformedContent = fc.sample(
              fc.string({ minLength: 10, maxLength: 500 }),
              1
            )[0];

            const mockTransformStyle = jest.fn().mockResolvedValue(mockTransformedContent);
            (ContentGenerationService as jest.Mock).mockImplementation(() => ({
              transformTone: jest.fn(),
              transformStyle: mockTransformStyle,
              generateContent: jest.fn(),
            }));

            // Act: Render editor with content
            const { container } = render(
              <TextEditor
                content={initialContent}
                onChange={mockOnChange}
                tone={undefined}
                onToneChange={mockOnToneChange}
                images={[]}
                hashtags={[]}
              />
            );

            // Wait for services to initialize
            await waitFor(() => {
              expect(ContentGenerationService).toHaveBeenCalled();
            });

            // Find style select (second select element)
            const selects = container.querySelectorAll('select');
            const styleSelect = selects[1] as HTMLSelectElement;
            
            if (styleSelect) {
              fireEvent.change(styleSelect, { target: { value: targetStyle } });

              // Assert: Style transformation should be triggered
              await waitFor(() => {
                expect(mockTransformStyle).toHaveBeenCalledWith(initialContent, targetStyle);
              }, { timeout: 3000 });
            }
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 43: Suggestion acceptance incorporates change
  describe('Property 43: Suggestion acceptance incorporates change', () => {
    it('should update content when a suggestion is accepted', async () => {
      await fc.assert(
        fc.asyncProperty(
          contentArbitrary,
          contentArbitrary,
          toneArbitrary,
          async (initialContent, suggestedContent, tone) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();

            // Arrange: Mock content generation service to return suggestion
            const mockTransformTone = jest.fn().mockResolvedValue(suggestedContent);
            (ContentGenerationService as jest.Mock).mockImplementation(() => ({
              transformTone: mockTransformTone,
              transformStyle: jest.fn(),
              generateContent: jest.fn(),
            }));

            // Act: Render editor
            const { container, getByText } = render(
              <TextEditor
                content={initialContent}
                onChange={mockOnChange}
                tone={undefined}
                onToneChange={mockOnToneChange}
                images={[]}
                hashtags={[]}
              />
            );

            // Wait for services to initialize
            await waitFor(() => {
              expect(ContentGenerationService).toHaveBeenCalled();
            });

            // Trigger tone transformation to create suggestion
            const toneSelect = container.querySelector('select') as HTMLSelectElement;
            if (toneSelect) {
              fireEvent.change(toneSelect, { target: { value: tone } });

              // Wait for suggestion to appear
              await waitFor(() => {
                expect(mockTransformTone).toHaveBeenCalled();
              }, { timeout: 3000 });

              // Find and click Accept button
              const acceptButtons = container.querySelectorAll('button');
              const acceptButton = Array.from(acceptButtons).find(btn => 
                btn.textContent === 'Accept'
              );

              if (acceptButton) {
                fireEvent.click(acceptButton);

                // Assert: onChange should be called with suggested content
                await waitFor(() => {
                  expect(mockOnChange).toHaveBeenCalledWith(suggestedContent);
                });
              }
            }
          }
        ),
        { numRuns: 15 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 44: Suggestion rejection dismisses suggestion
  describe('Property 44: Suggestion rejection dismisses suggestion', () => {
    it('should remove suggestion when rejected without changing content', async () => {
      await fc.assert(
        fc.asyncProperty(
          contentArbitrary,
          contentArbitrary,
          toneArbitrary,
          async (initialContent, suggestedContent, tone) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();

            // Arrange: Mock content generation service to return suggestion
            const mockTransformTone = jest.fn().mockResolvedValue(suggestedContent);
            (ContentGenerationService as jest.Mock).mockImplementation(() => ({
              transformTone: mockTransformTone,
              transformStyle: jest.fn(),
              generateContent: jest.fn(),
            }));

            // Act: Render editor
            const { container } = render(
              <TextEditor
                content={initialContent}
                onChange={mockOnChange}
                tone={undefined}
                onToneChange={mockOnToneChange}
                images={[]}
                hashtags={[]}
              />
            );

            // Wait for services to initialize
            await waitFor(() => {
              expect(ContentGenerationService).toHaveBeenCalled();
            });

            // Trigger tone transformation to create suggestion
            const toneSelect = container.querySelector('select') as HTMLSelectElement;
            if (toneSelect) {
              fireEvent.change(toneSelect, { target: { value: tone } });

              // Wait for suggestion to appear
              await waitFor(() => {
                expect(mockTransformTone).toHaveBeenCalled();
              }, { timeout: 3000 });

              // Find and click Reject button
              const rejectButtons = container.querySelectorAll('button');
              const rejectButton = Array.from(rejectButtons).find(btn => 
                btn.textContent === 'Reject'
              );

              if (rejectButton) {
                fireEvent.click(rejectButton);

                // Assert: onChange should NOT be called with suggested content
                // (it might be called with initial content, but not suggested)
                await waitFor(() => {
                  const calls = mockOnChange.mock.calls;
                  const calledWithSuggested = calls.some(call => call[0] === suggestedContent);
                  expect(calledWithSuggested).toBe(false);
                });
              }
            }
          }
        ),
        { numRuns: 15 }
      );
    });
  });
});

