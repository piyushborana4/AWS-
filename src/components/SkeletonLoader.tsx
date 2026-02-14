export function SkeletonLoader({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse bg-gray-200 rounded ${className}`}
      role="status"
      aria-label="Loading"
    >
      <span className="sr-only">Loading...</span>
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="bg-white rounded-lg shadow-md p-4 sm:p-6">
      <div className="space-y-3">
        <SkeletonLoader className="h-6 w-3/4" />
        <SkeletonLoader className="h-4 w-full" />
        <SkeletonLoader className="h-4 w-5/6" />
        <div className="flex gap-2 mt-4">
          <SkeletonLoader className="h-6 w-16" />
          <SkeletonLoader className="h-6 w-16" />
        </div>
      </div>
    </div>
  );
}

export function SkeletonDashboard() {
  return (
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Welcome Section Skeleton */}
      <div className="bg-white rounded-lg shadow-md p-4 sm:p-6">
        <SkeletonLoader className="h-8 w-48 mb-2" />
        <SkeletonLoader className="h-4 w-96" />
      </div>

      {/* Main Content Grid Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>

      {/* Quick Actions Skeleton */}
      <div className="bg-white rounded-lg shadow-md p-4 sm:p-6">
        <SkeletonLoader className="h-6 w-32 mb-4" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="p-3 sm:p-4 border-2 border-gray-200 rounded-lg">
              <SkeletonLoader className="h-12 w-12 mx-auto mb-2 rounded-full" />
              <SkeletonLoader className="h-4 w-20 mx-auto" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-3 border border-gray-200 rounded-md">
          <SkeletonLoader className="h-5 w-full mb-2" />
          <SkeletonLoader className="h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            {Array.from({ length: cols }).map((_, i) => (
              <th key={i} className="px-6 py-3">
                <SkeletonLoader className="h-4 w-24" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {Array.from({ length: rows }).map((_, rowIndex) => (
            <tr key={rowIndex}>
              {Array.from({ length: cols }).map((_, colIndex) => (
                <td key={colIndex} className="px-6 py-4">
                  <SkeletonLoader className="h-4 w-32" />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SkeletonChart() {
  return (
    <div className="bg-white rounded-lg shadow-md p-4 sm:p-6">
      <SkeletonLoader className="h-6 w-48 mb-6" />
      <div className="space-y-4">
        {[80, 60, 90, 70, 85].map((height, i) => (
          <div key={i} className="flex items-end gap-2">
            <SkeletonLoader className="h-4 w-16" />
            <SkeletonLoader className={`h-${height} flex-1`} />
          </div>
        ))}
      </div>
    </div>
  );
}
