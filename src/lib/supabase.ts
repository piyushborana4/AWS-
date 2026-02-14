/**
 * Backward compatibility re-export
 * All code should use supabase-client.ts directly, but this file
 * ensures old imports still work during HMR updates
 */
export * from './supabase-client';
export { supabase } from './supabase-client';
