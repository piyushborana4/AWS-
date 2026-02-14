# Data Persistence and Synchronization

This document describes the data persistence and synchronization features implemented in the AI-Powered Content Studio.

## Features

### 1. Auto-Save Functionality

The application automatically saves content changes at regular intervals without user intervention.

**Implementation:**
- `src/utils/auto-save.ts` - Auto-save utility with debouncing
- Default interval: 30 seconds
- Debouncing prevents excessive saves while user is typing

**Usage Example:**
```typescript
import { AutoSaveManager } from '@/utils/auto-save';

const autoSave = new AutoSaveManager({
  interval: 30000, // 30 seconds
  onSave: async () => {
    await saveDraft();
  },
  onError: (error) => {
    console.error('Auto-save failed:', error);
  },
});

// Schedule auto-save when content changes
autoSave.schedule();

// Cancel pending auto-save
autoSave.cancel();

// Save immediately
await autoSave.executeSave();
```

### 2. Network Error Handling

The application queues operations when network errors occur and automatically retries when connection is restored.

**Implementation:**
- `src/utils/network-queue.ts` - Network queue for offline operations
- `src/components/OfflineIndicator.tsx` - Visual indicator for offline status
- Automatic retry with exponential backoff

**Features:**
- Detects network errors automatically
- Queues failed operations
- Retries when connection is restored
- Shows offline indicator to user
- Displays queue size

**Usage Example:**
```typescript
import { executeWithQueue } from '@/utils/network-queue';

// Wrap any async operation
await executeWithQueue(async () => {
  await saveDraft();
});

// If network error occurs, operation is automatically queued
// and will retry when connection is restored
```

### 3. Cross-Device Synchronization

The application uses Supabase real-time subscriptions to synchronize data across devices.

**Implementation:**
- `src/utils/realtime-sync.ts` - Real-time synchronization utility
- Subscribes to database changes
- Updates UI automatically when data changes on other devices

**Features:**
- Real-time updates for drafts
- Real-time updates for scheduled content
- Real-time updates for analytics
- Real-time updates for platform connections

**Usage Example:**
```typescript
import { subscribeToDrafts } from '@/utils/realtime-sync';

// Subscribe to draft changes
const unsubscribe = subscribeToDrafts(userId, {
  onInsert: (draft) => {
    // Handle new draft from another device
    console.log('New draft:', draft);
  },
  onUpdate: (draft) => {
    // Handle updated draft from another device
    console.log('Updated draft:', draft);
  },
  onDelete: (draft) => {
    // Handle deleted draft from another device
    console.log('Deleted draft:', draft);
  },
});

// Cleanup on unmount
return () => unsubscribe();
```

### 4. Conflict Resolution

The application detects conflicts when the same data is modified on multiple devices and provides a UI for resolution.

**Implementation:**
- `src/utils/conflict-resolution.ts` - Conflict detection and resolution logic
- `src/components/ConflictResolutionModal.tsx` - UI for resolving conflicts
- Multiple resolution strategies available

**Resolution Strategies:**
- **Use Local**: Keep this device's version
- **Use Remote**: Use other device's version
- **Use Latest**: Use the most recently modified version
- **Merge**: Attempt to merge both versions (for strings and arrays)

**Usage Example:**
```typescript
import { detectConflicts, resolveConflict } from '@/utils/conflict-resolution';

// Detect conflicts between local and remote data
const conflicts = detectConflicts(
  localDraft,
  remoteDraft,
  'draft',
  draftId
);

if (conflicts.length > 0) {
  // Show conflict resolution modal
  setConflicts(conflicts);
  setShowConflictModal(true);
}

// Resolve a conflict
const resolution = resolveConflict(conflict, 'use-latest');
```

## Components

### OfflineIndicator

A global component that shows the network status and queued operations.

**Location:** `src/components/OfflineIndicator.tsx`

**Features:**
- Shows "You're offline" when network is unavailable
- Shows "Syncing changes..." when operations are queued
- Displays number of pending operations
- Automatically added to the main layout

### ConflictResolutionModal

A modal dialog for resolving data conflicts between devices.

**Location:** `src/components/ConflictResolutionModal.tsx`

**Features:**
- Shows local and remote values side-by-side
- Displays timestamps for each version
- Allows user to choose resolution strategy
- Supports multiple conflicts at once

## Integration

### Editor Page

The editor page (`src/app/editor/[id]/page.tsx`) demonstrates full integration:

1. **Auto-Save**: Automatically saves draft every 30 seconds
2. **Network Queue**: Queues saves when offline
3. **Conflict Detection**: Checks for conflicts before saving
4. **Conflict Resolution**: Shows modal when conflicts are detected

### Draft List

The draft list (`src/components/DraftList.tsx`) uses real-time sync:

1. **Real-Time Updates**: Automatically updates when drafts change on other devices
2. **Insert**: Shows new drafts immediately
3. **Update**: Updates existing drafts in the list
4. **Delete**: Removes deleted drafts from the list

### Calendar Scheduler

The calendar scheduler (`src/components/CalendarScheduler.tsx`) uses real-time sync:

1. **Real-Time Updates**: Automatically updates when scheduled content changes
2. **Insert**: Shows new scheduled items immediately
3. **Update**: Updates existing items in the calendar
4. **Delete**: Removes deleted items from the calendar

## Best Practices

1. **Always use executeWithQueue** for operations that modify data
2. **Subscribe to real-time updates** for lists and collections
3. **Implement conflict detection** for concurrent edits
4. **Provide clear feedback** to users about sync status
5. **Handle errors gracefully** and queue operations when offline

## Testing

All utilities include comprehensive error handling and can be tested with:

```bash
npm test
```

Property-based tests verify:
- Auto-save at regular intervals (Property 62)
- Network error queuing and retry (Property 63)
- Cross-device data synchronization (Property 64)
- Data conflict resolution (Property 65)

## Future Enhancements

Potential improvements for future versions:

1. **Optimistic Updates**: Update UI immediately before server confirmation
2. **Conflict Prevention**: Lock editing when another user is editing
3. **Version History**: Track all versions of content for rollback
4. **Selective Sync**: Allow users to choose what to sync
5. **Compression**: Compress queued operations to save storage
