import * as fc from 'fast-check';
import { AuthService } from '../auth.service';
import { supabase } from '@/lib/supabase-client';

// Mock Supabase
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signUp: jest.fn(),
      signInWithPassword: jest.fn(),
      signOut: jest.fn(),
      getUser: jest.fn(),
    },
    from: jest.fn(() => ({
      insert: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn(),
      update: jest.fn().mockReturnThis(),
    })),
  },
}));

describe('AuthService Property-Based Tests', () => {
  let authService: AuthService;

  beforeEach(() => {
    authService = new AuthService();
    jest.clearAllMocks();
  });

  // Feature: ai-powered-content-studio, Property 1: Valid credential authentication
  describe('Property 1: Valid credential authentication', () => {
    it('should authenticate successfully with valid credentials and return a session token', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.string({ minLength: 8, maxLength: 50 }),
          async (email, password) => {
            // Arrange: Mock successful authentication
            const mockSession = {
              access_token: fc.sample(fc.uuid(), 1)[0],
              refresh_token: fc.sample(fc.uuid(), 1)[0],
              expires_in: 3600,
              token_type: 'bearer',
              user: {
                id: fc.sample(fc.uuid(), 1)[0],
                email,
                created_at: new Date().toISOString(),
              },
            };

            (supabase.auth.signInWithPassword as jest.Mock).mockResolvedValue({
              data: { session: mockSession },
              error: null,
            });

            // Act: Sign in with valid credentials
            const session = await authService.signIn(email, password);

            // Assert: Should return a valid session with token
            expect(session).toBeDefined();
            expect(session.access_token).toBeDefined();
            expect(typeof session.access_token).toBe('string');
            expect(session.access_token.length).toBeGreaterThan(0);
            expect(session.user.email).toBe(email);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 2: Invalid credential rejection
  describe('Property 2: Invalid credential rejection', () => {
    it('should reject authentication with invalid credentials and return descriptive error', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.string({ minLength: 1, maxLength: 50 }),
          async (email, password) => {
            // Arrange: Mock authentication failure
            const mockError = new Error('Invalid login credentials');

            (supabase.auth.signInWithPassword as jest.Mock).mockResolvedValue({
              data: { session: null },
              error: mockError,
            });

            // Act & Assert: Should throw error with descriptive message
            try {
              await authService.signIn(email, password);
              // If we reach here, the test should fail
              expect(true).toBe(false);
            } catch (error: any) {
              expect(error).toBeDefined();
              expect(error.message).toBeDefined();
              expect(typeof error.message).toBe('string');
              expect(error.message.length).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 3: Profile retrieval consistency
  describe('Property 3: Profile retrieval consistency', () => {
    it('should retrieve the same profile data that was stored during registration or update', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.emailAddress(),
          fc.string({ minLength: 1, maxLength: 50 }),
          fc.string({ minLength: 1, maxLength: 100 }),
          async (userId, email, displayName, timezone) => {
            // Arrange: Mock stored profile data
            const storedProfile = {
              id: userId,
              display_name: displayName,
              avatar: null,
              timezone,
              preferences: {
                defaultTone: 'professional',
                defaultPlatforms: [],
                autoSaveInterval: 30,
                notificationsEnabled: true,
              },
              updated_at: new Date().toISOString(),
            };

            (supabase.auth.getUser as jest.Mock).mockResolvedValue({
              data: {
                user: {
                  id: userId,
                  email,
                  created_at: new Date().toISOString(),
                },
              },
              error: null,
            });

            const mockFrom = supabase.from as jest.Mock;
            const mockChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: storedProfile,
                error: null,
              }),
            };
            mockFrom.mockReturnValue(mockChain);

            // Act: Retrieve user profile
            const user = await authService.getUser(userId);

            // Assert: Retrieved profile should match stored data
            expect(user.id).toBe(userId);
            expect(user.email).toBe(email);
            expect(user.profile.displayName).toBe(displayName);
            expect(user.profile.timezone).toBe(timezone);
            expect(user.profile.preferences).toEqual(storedProfile.preferences);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 4: Logout session invalidation
  describe('Property 4: Logout session invalidation', () => {
    it('should invalidate session after logout such that subsequent requests are rejected', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.emailAddress(),
          async (userId, email) => {
            // Arrange: Mock successful logout
            (supabase.auth.signOut as jest.Mock).mockResolvedValue({
              error: null,
            });

            // Mock that after logout, getUser fails with error
            const authError = new Error('Not authenticated');
            (supabase.auth.getUser as jest.Mock).mockResolvedValue({
              data: { user: null },
              error: authError,
            });

            // Act: Sign out
            await authService.signOut();

            // Assert: Subsequent requests should fail
            try {
              await authService.getUser(userId);
              // If we reach here, the test should fail
              expect(true).toBe(false);
            } catch (error: any) {
              expect(error).toBeDefined();
              expect(error.message).toBeDefined();
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 5: Registration creates user
  describe('Property 5: Registration creates user', () => {
    it('should create a user record that can be retrieved and authenticated', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.string({ minLength: 8, maxLength: 50 }),
          async (email, password) => {
            // Arrange: Mock successful registration
            const mockUserId = fc.sample(fc.uuid(), 1)[0];
            const mockUser = {
              id: mockUserId,
              email,
              created_at: new Date().toISOString(),
            };

            (supabase.auth.signUp as jest.Mock).mockResolvedValue({
              data: { user: mockUser },
              error: null,
            });

            const mockFrom = supabase.from as jest.Mock;
            const mockChain = {
              insert: jest.fn().mockReturnThis(),
            };
            mockFrom.mockReturnValue(mockChain);
            mockChain.insert.mockResolvedValue({ error: null });

            // Act: Register new user
            const user = await authService.signUp(email, password);

            // Assert: User should be created with valid data
            expect(user).toBeDefined();
            expect(user.id).toBe(mockUserId);
            expect(user.email).toBe(email);
            expect(user.profile).toBeDefined();
            expect(user.profile.displayName).toBe(email.split('@')[0]);
            expect(user.createdAt).toBeInstanceOf(Date);

            // Verify profile was created
            expect(mockChain.insert).toHaveBeenCalledWith(
              expect.objectContaining({
                id: mockUserId,
                display_name: email.split('@')[0],
              })
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

