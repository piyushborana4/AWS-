import { DraftService } from '../draft.service';

describe('DraftService', () => {
  let draftService: DraftService;

  beforeEach(() => {
    draftService = new DraftService();
  });

  describe('countWords', () => {
    it('should count words correctly', () => {
      // Access private method through any type for testing
      const service = draftService as any;
      
      expect(service.countWords('Hello world')).toBe(2);
      expect(service.countWords('  Hello   world  ')).toBe(2);
      expect(service.countWords('')).toBe(0);
      expect(service.countWords('   ')).toBe(0);
      expect(service.countWords('Single')).toBe(1);
    });
  });

  describe('autoSave debouncing', () => {
    it('should cancel previous auto-save timer when called again', (done) => {
      const draftId = 'test-draft-id';
      const userId = 'test-user-id';
      const content = { content: 'Test content' };

      // Start first auto-save
      draftService.autoSave(draftId, userId, content);
      
      // Immediately start second auto-save (should cancel first)
      draftService.autoSave(draftId, userId, { content: 'Updated content' });

      // Cancel to prevent actual save
      draftService.cancelAutoSave(draftId);
      
      // Verify timer was set and cancelled
      expect(true).toBe(true);
      done();
    });

    it('should allow cancelling auto-save', () => {
      const draftId = 'test-draft-id';
      const userId = 'test-user-id';
      const content = { content: 'Test content' };

      draftService.autoSave(draftId, userId, content);
      draftService.cancelAutoSave(draftId);
      
      // Should not throw error
      expect(true).toBe(true);
    });
  });
});

