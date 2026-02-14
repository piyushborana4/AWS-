import { supabase } from '@/lib/supabase-client';
import { User, UserProfile } from '@/types';

export class AuthService {
  async signUp(email: string, password: string): Promise<User> {
    try {
      console.log('🔐 Attempting signup for:', email);
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        console.error('❌ Signup error:', error);
        throw error;
      }
      
      if (!data.user) {
        throw new Error('User creation failed - no user returned');
      }

      console.log('✅ User created:', data.user.id);

      // Create profile for the new user
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          id: data.user.id,
          display_name: email.split('@')[0],
        });

      if (profileError) {
        console.error('❌ Profile creation error:', profileError);
        throw profileError;
      }

      console.log('✅ Profile created');

      return {
        id: data.user.id,
        email: data.user.email!,
        profile: {
          displayName: email.split('@')[0],
          timezone: 'UTC',
          preferences: {
            defaultTone: 'professional',
            defaultPlatforms: [],
            autoSaveInterval: 30,
            notificationsEnabled: true,
          },
        },
        createdAt: new Date(data.user.created_at),
        updatedAt: new Date(),
      };
    } catch (error) {
      console.error('❌ SignUp failed:', error);
      throw error;
    }
  }

  async signIn(email: string, password: string) {
    try {
      console.log('🔐 Attempting signin for:', email);
      
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        console.error('❌ Signin error:', error);
        throw error;
      }
      
      console.log('✅ Signin successful');
      return data.session;
    } catch (error) {
      console.error('❌ SignIn failed:', error);
      throw error;
    }
  }

  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }

  async getUser(userId: string): Promise<User> {
    const { data: authUser, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!authUser.user || authUser.user.id !== userId) {
      throw new Error('User not found or unauthorized');
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (profileError) throw profileError;

    return {
      id: authUser.user.id,
      email: authUser.user.email!,
      profile: {
        displayName: profile.display_name || '',
        avatar: profile.avatar,
        timezone: profile.timezone || 'UTC',
        preferences: profile.preferences || {
          defaultTone: 'professional',
          defaultPlatforms: [],
          autoSaveInterval: 30,
          notificationsEnabled: true,
        },
      },
      createdAt: new Date(authUser.user.created_at),
      updatedAt: new Date(profile.updated_at),
    };
  }

  async updateProfile(userId: string, profile: Partial<UserProfile>): Promise<User> {
    const { error } = await supabase
      .from('profiles')
      .update({
        display_name: profile.displayName,
        avatar: profile.avatar,
        timezone: profile.timezone,
        preferences: profile.preferences,
      })
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;

    return this.getUser(userId);
  }
}

export const authService = new AuthService();
