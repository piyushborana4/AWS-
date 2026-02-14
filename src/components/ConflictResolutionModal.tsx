'use client';

import { useState } from 'react';
import { DataConflict, ConflictResolutionStrategy, resolveConflict } from '@/utils/conflict-resolution';

interface ConflictResolutionModalProps {
  conflicts: DataConflict[];
  onResolve: (resolutions: Map<string, any>) => void;
  onCancel: () => void;
  entityType: string;
}

export function ConflictResolutionModal({
  conflicts,
  onResolve,
  onCancel,
  entityType,
}: ConflictResolutionModalProps) {
  const [selectedStrategies, setSelectedStrategies] = useState<Map<string, ConflictResolutionStrategy>>(
    new Map(conflicts.map(c => [c.field, 'use-latest']))
  );

  const handleStrategyChange = (field: string, strategy: ConflictResolutionStrategy) => {
    const newStrategies = new Map(selectedStrategies);
    newStrategies.set(field, strategy);
    setSelectedStrategies(newStrategies);
  };

  const handleResolve = () => {
    const resolutions = new Map<string, any>();

    for (const conflict of conflicts) {
      const strategy = selectedStrategies.get(conflict.field) || 'use-latest';
      const resolution = resolveConflict(conflict, strategy);
      resolutions.set(conflict.field, resolution.resolvedValue);
    }

    onResolve(resolutions);
  };

  const formatValue = (value: any): string => {
    if (value == null) return 'null';
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return `[${value.length} items]`;
    if (typeof value === 'object') return JSON.stringify(value, null, 2);
    return String(value);
  };

  const formatTimestamp = (date: Date): string => {
    return new Date(date).toLocaleString();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-900">
            Resolve Data Conflicts
          </h2>
          <p className="text-sm text-gray-600 mt-1">
            Changes were made on multiple devices. Please choose how to resolve each conflict.
          </p>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="space-y-6">
            {conflicts.map((conflict) => (
              <div key={conflict.id} className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-medium text-gray-900 capitalize">
                      {conflict.field.replace(/_/g, ' ')}
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                      Field has different values on different devices
                    </p>
                  </div>
                </div>

                {/* Local Value */}
                <div className="mb-3">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-sm font-medium text-blue-700">
                      This Device
                    </label>
                    <span className="text-xs text-gray-500">
                      {formatTimestamp(conflict.localTimestamp)}
                    </span>
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded p-3 text-sm text-gray-800 whitespace-pre-wrap">
                    {formatValue(conflict.localValue)}
                  </div>
                </div>

                {/* Remote Value */}
                <div className="mb-3">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-sm font-medium text-green-700">
                      Other Device
                    </label>
                    <span className="text-xs text-gray-500">
                      {formatTimestamp(conflict.remoteTimestamp)}
                    </span>
                  </div>
                  <div className="bg-green-50 border border-green-200 rounded p-3 text-sm text-gray-800 whitespace-pre-wrap">
                    {formatValue(conflict.remoteValue)}
                  </div>
                </div>

                {/* Resolution Strategy */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Resolution Strategy
                  </label>
                  <select
                    value={selectedStrategies.get(conflict.field) || 'use-latest'}
                    onChange={(e) => handleStrategyChange(conflict.field, e.target.value as ConflictResolutionStrategy)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="use-local">Use This Device&apos;s Version</option>
                    <option value="use-remote">Use Other Device&apos;s Version</option>
                    <option value="use-latest">Use Most Recent Version</option>
                    {(Array.isArray(conflict.localValue) || typeof conflict.localValue === 'string') && (
                      <option value="merge">Merge Both Versions</option>
                    )}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={handleResolve}
            className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700"
          >
            Resolve Conflicts
          </button>
        </div>
      </div>
    </div>
  );
}
