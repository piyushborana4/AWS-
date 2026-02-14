/**
 * Conflict resolution utility for handling data conflicts between devices
 */

export interface DataConflict<T = any> {
  id: string;
  field: string;
  localValue: T;
  remoteValue: T;
  localTimestamp: Date;
  remoteTimestamp: Date;
  entityType: string; // 'draft', 'scheduled_content', etc.
  entityId: string;
}

export type ConflictResolutionStrategy = 
  | 'use-local'
  | 'use-remote'
  | 'use-latest'
  | 'merge'
  | 'manual';

export interface ConflictResolution<T = any> {
  strategy: ConflictResolutionStrategy;
  resolvedValue: T;
  timestamp: Date;
}

/**
 * Detect conflicts between local and remote data
 */
export function detectConflicts<T extends Record<string, any>>(
  local: T & { updated_at?: Date | string },
  remote: T & { updated_at?: Date | string },
  entityType: string,
  entityId: string,
  fieldsToCheck?: string[]
): DataConflict[] {
  const conflicts: DataConflict[] = [];

  // Get fields to check
  const fields = fieldsToCheck || Object.keys(local).filter(key => 
    key !== 'id' && 
    key !== 'created_at' && 
    key !== 'updated_at' &&
    key !== 'user_id'
  );

  const localTimestamp = local.updated_at ? new Date(local.updated_at) : new Date();
  const remoteTimestamp = remote.updated_at ? new Date(remote.updated_at) : new Date();

  // Check each field for conflicts
  for (const field of fields) {
    const localValue = local[field];
    const remoteValue = remote[field];

    // Check if values are different
    if (!areValuesEqual(localValue, remoteValue)) {
      conflicts.push({
        id: `${entityId}_${field}`,
        field,
        localValue,
        remoteValue,
        localTimestamp,
        remoteTimestamp,
        entityType,
        entityId,
      });
    }
  }

  return conflicts;
}

/**
 * Compare two values for equality (handles objects and arrays)
 */
function areValuesEqual(a: any, b: any): boolean {
  if (a === b) return true;
  if (a == null || b == null) return false;
  if (typeof a !== typeof b) return false;

  // Handle arrays
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((val, index) => areValuesEqual(val, b[index]));
  }

  // Handle objects
  if (typeof a === 'object' && typeof b === 'object') {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    return keysA.every(key => areValuesEqual(a[key], b[key]));
  }

  return false;
}

/**
 * Resolve a conflict using the specified strategy
 */
export function resolveConflict<T>(
  conflict: DataConflict<T>,
  strategy: ConflictResolutionStrategy
): ConflictResolution<T> {
  let resolvedValue: T;

  switch (strategy) {
    case 'use-local':
      resolvedValue = conflict.localValue;
      break;

    case 'use-remote':
      resolvedValue = conflict.remoteValue;
      break;

    case 'use-latest':
      // Use the value with the most recent timestamp
      resolvedValue = conflict.localTimestamp > conflict.remoteTimestamp
        ? conflict.localValue
        : conflict.remoteValue;
      break;

    case 'merge':
      // Attempt to merge values (works for strings and arrays)
      resolvedValue = mergeValues(conflict.localValue, conflict.remoteValue);
      break;

    case 'manual':
      // Manual resolution required - return local value as default
      resolvedValue = conflict.localValue;
      break;

    default:
      resolvedValue = conflict.localValue;
  }

  return {
    strategy,
    resolvedValue,
    timestamp: new Date(),
  };
}

/**
 * Merge two values (best effort)
 */
function mergeValues<T>(local: T, remote: T): T {
  // Handle strings - concatenate with separator
  if (typeof local === 'string' && typeof remote === 'string') {
    return `${local}\n---\n${remote}` as T;
  }

  // Handle arrays - combine and deduplicate
  if (Array.isArray(local) && Array.isArray(remote)) {
    const combined = [...local, ...remote];
    const unique = Array.from(new Set(combined.map(item => JSON.stringify(item))))
      .map(item => JSON.parse(item));
    return unique as T;
  }

  // Handle objects - merge properties
  if (typeof local === 'object' && typeof remote === 'object' && local !== null && remote !== null) {
    return { ...local, ...remote };
  }

  // Default to local value
  return local;
}

/**
 * Resolve multiple conflicts
 */
export function resolveConflicts<T>(
  conflicts: DataConflict<T>[],
  strategy: ConflictResolutionStrategy
): Map<string, ConflictResolution<T>> {
  const resolutions = new Map<string, ConflictResolution<T>>();

  for (const conflict of conflicts) {
    const resolution = resolveConflict(conflict, strategy);
    resolutions.set(conflict.field, resolution);
  }

  return resolutions;
}

/**
 * Apply conflict resolutions to an entity
 */
export function applyResolutions<T extends Record<string, any>>(
  entity: T,
  resolutions: Map<string, ConflictResolution<any>>
): T {
  const resolved: Record<string, any> = { ...entity };

  for (const [field, resolution] of resolutions.entries()) {
    resolved[field] = resolution.resolvedValue;
  }

  return resolved as T;
}

/**
 * Get default resolution strategy based on entity type and field
 */
export function getDefaultStrategy(
  entityType: string,
  field: string
): ConflictResolutionStrategy {
  // Use latest timestamp for most fields
  if (field === 'content' || field === 'title') {
    return 'use-latest';
  }

  // Merge arrays
  if (field === 'images' || field === 'hashtags' || field === 'platforms') {
    return 'merge';
  }

  // Use latest for other fields
  return 'use-latest';
}

/**
 * Check if conflicts exist
 */
export function hasConflicts(conflicts: DataConflict[]): boolean {
  return conflicts.length > 0;
}

/**
 * Group conflicts by entity
 */
export function groupConflictsByEntity(
  conflicts: DataConflict[]
): Map<string, DataConflict[]> {
  const grouped = new Map<string, DataConflict[]>();

  for (const conflict of conflicts) {
    const key = `${conflict.entityType}_${conflict.entityId}`;
    const existing = grouped.get(key) || [];
    grouped.set(key, [...existing, conflict]);
  }

  return grouped;
}
