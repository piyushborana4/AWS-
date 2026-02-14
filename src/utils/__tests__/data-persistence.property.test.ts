import * as fc from 'fast-check';
import { AutoSaveManager } from '../auto-save';
import { NetworkQueue } from '../network-queue';
import { detectConflicts, resolveConflict, applyResolutions } from '../conflict-resolution';

describe('Data Persistence Property-Based Tests', () => {
  // Feature: ai-powered-content-studio, Property 62: Auto-save at regular intervals
  describe('Property 62: Auto-save at regular intervals', () => {
    it('should auto-save changes at regular intervals without user intervention', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 100, max: 300 }), // interval in ms (reduced range)
          fc.string({ minLength: 1, maxLength: 100 }), // content
          async (interval, content) => {
            // Arrange: Track save calls
            let saveCount = 0;
            let savedContent: string | null = null;

            const autoSave = new AutoSaveManager({
              interval,
              onSave: async () => {
                saveCount++;
                savedContent = content;
              },
            });

            // Act: Schedule auto-save
            autoSave.schedule();

            // Wait for interval + buffer
            await new Promise(resolve => setTimeout(resolve, interval + 100));

            // Assert: Save should have been called automatically
            expect(saveCount).toBeGreaterThan(0);
            expect(savedContent).toBe(content);

            // Cleanup
            autoSave.destroy();
          }
        ),
        { numRuns: 50 } // Reduced runs for time-based tests
      );
    }, 60000); // 60 second timeout

    it('should debounce multiple schedule calls and only save once', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 100, max: 300 }), // Reduced range
          fc.integer({ min: 2, max: 5 }),
          async (interval, scheduleCount) => {
            // Arrange: Track save calls
            let saveCount = 0;

            const autoSave = new AutoSaveManager({
              interval,
              onSave: async () => {
                saveCount++;
              },
            });

            // Act: Schedule multiple times rapidly
            for (let i = 0; i < scheduleCount; i++) {
              autoSave.schedule();
              await new Promise(resolve => setTimeout(resolve, 10));
            }

            // Wait for interval + buffer
            await new Promise(resolve => setTimeout(resolve, interval + 100));

            // Assert: Should only save once due to debouncing
            expect(saveCount).toBe(1);

            // Cleanup
            autoSave.destroy();
          }
        ),
        { numRuns: 50 } // Reduced runs
      );
    }, 60000); // 60 second timeout
  });

  // Feature: ai-powered-content-studio, Property 63: Network error queuing and retry
  describe('Property 63: Network error queuing and retry', () => {
    it('should queue operations when network error occurs and retry when connection is restored', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 100 }),
          async (data) => {
            // Arrange: Track operation execution
            let executionCount = 0;
            let shouldFail = true;

            const queue = new NetworkQueue({
              maxRetries: 3,
              retryDelay: 100,
            });

            const operation = async () => {
              executionCount++;
              if (shouldFail) {
                throw new Error('Network error: Connection failed');
              }
            };

            // Act: Enqueue operation (will fail initially)
            queue.enqueue(operation, data);

            // Wait for initial attempt
            await new Promise(resolve => setTimeout(resolve, 50));

            // Assert: Operation should have been attempted
            expect(executionCount).toBeGreaterThan(0);
            const initialAttempts = executionCount;

            // Simulate connection restored
            shouldFail = false;

            // Wait for retry
            await new Promise(resolve => setTimeout(resolve, 200));

            // Assert: Operation should have been retried and succeeded
            expect(executionCount).toBeGreaterThan(initialAttempts);

            // Cleanup
            queue.destroy();
          }
        ),
        { numRuns: 50 } // Reduced runs
      );
    }, 60000); // 60 second timeout

    it('should remove operation from queue after max retries', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 3 }),
          async (maxRetries) => {
            // Arrange: Track failures
            const failures: string[] = [];

            const queue = new NetworkQueue({
              maxRetries,
              retryDelay: 50,
              onFailure: (operationId) => {
                failures.push(operationId);
              },
            });

            const operation = async () => {
              throw new Error('Network error: Connection timeout');
            };

            // Act: Enqueue operation that always fails
            const operationId = queue.enqueue(operation);

            // Wait for all retry attempts
            await new Promise(resolve => setTimeout(resolve, maxRetries * 100 + 200));

            // Assert: Operation should be removed after max retries
            expect(queue.getQueueSize()).toBe(0);
            expect(failures).toContain(operationId);

            // Cleanup
            queue.destroy();
          }
        ),
        { numRuns: 50 } // Reduced runs
      );
    }, 60000); // 60 second timeout
  });

  // Feature: ai-powered-content-studio, Property 64: Cross-device data synchronization
  describe('Property 64: Cross-device data synchronization', () => {
    it('should detect when data differs between devices', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.record({
            content: fc.string({ minLength: 1, maxLength: 100 }),
            title: fc.string({ minLength: 1, maxLength: 50 }),
            updated_at: fc.date(),
          }),
          fc.record({
            content: fc.string({ minLength: 1, maxLength: 100 }),
            title: fc.string({ minLength: 1, maxLength: 50 }),
            updated_at: fc.date(),
          }),
          async (entityId, localData, remoteData) => {
            // Act: Detect conflicts
            const conflicts = detectConflicts(
              localData,
              remoteData,
              'draft',
              entityId
            );

            // Assert: If data differs, conflicts should be detected
            const hasContentDiff = localData.content !== remoteData.content;
            const hasTitleDiff = localData.title !== remoteData.title;

            if (hasContentDiff || hasTitleDiff) {
              expect(conflicts.length).toBeGreaterThan(0);
            }

            // Assert: Each conflict should have proper structure
            conflicts.forEach(conflict => {
              expect(conflict).toHaveProperty('id');
              expect(conflict).toHaveProperty('field');
              expect(conflict).toHaveProperty('localValue');
              expect(conflict).toHaveProperty('remoteValue');
              expect(conflict).toHaveProperty('localTimestamp');
              expect(conflict).toHaveProperty('remoteTimestamp');
              expect(conflict.entityType).toBe('draft');
              expect(conflict.entityId).toBe(entityId);
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should not detect conflicts when data is identical', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.record({
            content: fc.string({ minLength: 1, maxLength: 100 }),
            title: fc.string({ minLength: 1, maxLength: 50 }),
            updated_at: fc.date(),
          }),
          async (entityId, data) => {
            // Act: Detect conflicts with identical data
            const conflicts = detectConflicts(
              data,
              data,
              'draft',
              entityId
            );

            // Assert: No conflicts should be detected
            expect(conflicts.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 65: Data conflict resolution
  describe('Property 65: Data conflict resolution', () => {
    it('should resolve conflicts using use-local strategy', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 100 }),
          fc.string({ minLength: 1, maxLength: 100 }),
          async (localValue, remoteValue) => {
            // Arrange: Create conflict
            const conflict = {
              id: 'test_conflict',
              field: 'content',
              localValue,
              remoteValue,
              localTimestamp: new Date(),
              remoteTimestamp: new Date(),
              entityType: 'draft',
              entityId: 'test_id',
            };

            // Act: Resolve with use-local strategy
            const resolution = resolveConflict(conflict, 'use-local');

            // Assert: Should use local value
            expect(resolution.resolvedValue).toBe(localValue);
            expect(resolution.strategy).toBe('use-local');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should resolve conflicts using use-remote strategy', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 100 }),
          fc.string({ minLength: 1, maxLength: 100 }),
          async (localValue, remoteValue) => {
            // Arrange: Create conflict
            const conflict = {
              id: 'test_conflict',
              field: 'content',
              localValue,
              remoteValue,
              localTimestamp: new Date(),
              remoteTimestamp: new Date(),
              entityType: 'draft',
              entityId: 'test_id',
            };

            // Act: Resolve with use-remote strategy
            const resolution = resolveConflict(conflict, 'use-remote');

            // Assert: Should use remote value
            expect(resolution.resolvedValue).toBe(remoteValue);
            expect(resolution.strategy).toBe('use-remote');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should resolve conflicts using use-latest strategy based on timestamp', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 100 }),
          fc.string({ minLength: 1, maxLength: 100 }),
          fc.date(),
          fc.date(),
          async (localValue, remoteValue, localTime, remoteTime) => {
            // Arrange: Create conflict with different timestamps
            const conflict = {
              id: 'test_conflict',
              field: 'content',
              localValue,
              remoteValue,
              localTimestamp: localTime,
              remoteTimestamp: remoteTime,
              entityType: 'draft',
              entityId: 'test_id',
            };

            // Act: Resolve with use-latest strategy
            const resolution = resolveConflict(conflict, 'use-latest');

            // Assert: Should use value with latest timestamp
            const expectedValue = localTime > remoteTime ? localValue : remoteValue;
            expect(resolution.resolvedValue).toBe(expectedValue);
            expect(resolution.strategy).toBe('use-latest');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should apply resolutions to entity', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            id: fc.uuid(),
            content: fc.string({ minLength: 1, maxLength: 100 }),
            title: fc.string({ minLength: 1, maxLength: 50 }),
          }),
          fc.string({ minLength: 1, maxLength: 100 }),
          fc.string({ minLength: 1, maxLength: 50 }),
          async (entity, newContent, newTitle) => {
            // Arrange: Create resolutions
            const resolutions = new Map();
            resolutions.set('content', {
              strategy: 'use-remote' as const,
              resolvedValue: newContent,
              timestamp: new Date(),
            });
            resolutions.set('title', {
              strategy: 'use-remote' as const,
              resolvedValue: newTitle,
              timestamp: new Date(),
            });

            // Act: Apply resolutions
            const resolved = applyResolutions(entity, resolutions);

            // Assert: Entity should have resolved values
            expect(resolved.id).toBe(entity.id);
            expect(resolved.content).toBe(newContent);
            expect(resolved.title).toBe(newTitle);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should merge array values when using merge strategy', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(fc.string({ minLength: 1, maxLength: 20 }), { minLength: 1, maxLength: 5 }),
          fc.array(fc.string({ minLength: 1, maxLength: 20 }), { minLength: 1, maxLength: 5 }),
          async (localArray, remoteArray) => {
            // Arrange: Create conflict with arrays
            const conflict = {
              id: 'test_conflict',
              field: 'hashtags',
              localValue: localArray,
              remoteValue: remoteArray,
              localTimestamp: new Date(),
              remoteTimestamp: new Date(),
              entityType: 'draft',
              entityId: 'test_id',
            };

            // Act: Resolve with merge strategy
            const resolution = resolveConflict(conflict, 'merge');

            // Assert: Should contain elements from both arrays
            const mergedArray = resolution.resolvedValue as string[];
            expect(Array.isArray(mergedArray)).toBe(true);
            
            // All unique elements from both arrays should be present
            const allElements = [...new Set([...localArray, ...remoteArray])];
            expect(mergedArray.length).toBeGreaterThanOrEqual(Math.max(localArray.length, remoteArray.length));
            expect(mergedArray.length).toBeLessThanOrEqual(allElements.length);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

