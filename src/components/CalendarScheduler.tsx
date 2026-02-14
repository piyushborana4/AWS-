'use client';

import { useState, useEffect } from 'react';
import { ScheduledContent, Platform } from '@/types';
import { schedulingService, ScheduleConflict } from '@/services/scheduling.service';
import { subscribeToScheduledContent } from '@/utils/realtime-sync';

interface CalendarSchedulerProps {
  userId: string;
}

interface CalendarDay {
  date: Date;
  isCurrentMonth: boolean;
  scheduledItems: ScheduledContent[];
}

export function CalendarScheduler({ userId }: CalendarSchedulerProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [scheduledContent, setScheduledContent] = useState<ScheduledContent[]>([]);
  const [calendarDays, setCalendarDays] = useState<CalendarDay[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedItem, setSelectedItem] = useState<ScheduledContent | null>(null);
  const [draggedItem, setDraggedItem] = useState<ScheduledContent | null>(null);
  const [conflicts, setConflicts] = useState<ScheduleConflict[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Load scheduled content
  useEffect(() => {
    loadScheduledContent();

    // Subscribe to real-time updates
    const unsubscribe = subscribeToScheduledContent(userId, {
      onInsert: (content) => {
        setScheduledContent(prev => [...prev, content]);
      },
      onUpdate: (content) => {
        setScheduledContent(prev => prev.map(c => c.id === content.id ? content : c));
      },
      onDelete: (content) => {
        setScheduledContent(prev => prev.filter(c => c.id !== content.id));
      },
    });

    return () => {
      unsubscribe();
    };
  }, [userId, currentDate]);

  // Generate calendar days
  useEffect(() => {
    generateCalendarDays();
  }, [currentDate, scheduledContent]);

  const loadScheduledContent = async () => {
    try {
      setLoading(true);
      setError(null);

      // Get start and end of month
      const startOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      const endOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0, 23, 59, 59);

      const content = await schedulingService.getScheduleByRange(userId, startOfMonth, endOfMonth);
      setScheduledContent(content);
    } catch (err) {
      console.error('Failed to load scheduled content:', err);
      setError('Failed to load scheduled content');
    } finally {
      setLoading(false);
    }
  };

  const generateCalendarDays = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    // Get first day of month
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    // Get day of week for first day (0 = Sunday)
    const firstDayOfWeek = firstDay.getDay();

    // Calculate days to show from previous month
    const daysFromPrevMonth = firstDayOfWeek;

    // Calculate total days to show
    const totalDays = 42; // 6 weeks

    const days: CalendarDay[] = [];

    // Add days from previous month
    for (let i = daysFromPrevMonth - 1; i >= 0; i--) {
      const date = new Date(year, month, -i);
      days.push({
        date,
        isCurrentMonth: false,
        scheduledItems: getItemsForDate(date),
      });
    }

    // Add days from current month
    for (let i = 1; i <= lastDay.getDate(); i++) {
      const date = new Date(year, month, i);
      days.push({
        date,
        isCurrentMonth: true,
        scheduledItems: getItemsForDate(date),
      });
    }

    // Add days from next month
    const remainingDays = totalDays - days.length;
    for (let i = 1; i <= remainingDays; i++) {
      const date = new Date(year, month + 1, i);
      days.push({
        date,
        isCurrentMonth: false,
        scheduledItems: getItemsForDate(date),
      });
    }

    setCalendarDays(days);
  };

  const getItemsForDate = (date: Date): ScheduledContent[] => {
    return scheduledContent.filter(item => {
      const itemDate = new Date(item.publishTime);
      return (
        itemDate.getDate() === date.getDate() &&
        itemDate.getMonth() === date.getMonth() &&
        itemDate.getFullYear() === date.getFullYear()
      );
    });
  };

  const handlePreviousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const handleDateClick = (date: Date) => {
    setSelectedDate(date);
    setShowCreateModal(true);
  };

  const handleItemClick = (item: ScheduledContent, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedItem(item);
  };

  const handleDragStart = (item: ScheduledContent, e: React.DragEvent) => {
    setDraggedItem(item);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = async (date: Date, e: React.DragEvent) => {
    e.preventDefault();
    
    if (!draggedItem) return;

    try {
      // Keep the same time, just change the date
      const newPublishTime = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
        draggedItem.publishTime.getHours(),
        draggedItem.publishTime.getMinutes()
      );

      // Check for conflicts
      const conflictList = await schedulingService.checkConflicts(
        userId,
        newPublishTime,
        draggedItem.platforms,
        draggedItem.id
      );

      if (conflictList.length > 0) {
        setConflicts(conflictList);
        setError(`Conflict detected: ${conflictList.length} item(s) already scheduled at this time`);
        return;
      }

      // Update the schedule
      await schedulingService.updateSchedule(draggedItem.id, newPublishTime);
      
      // Reload content
      await loadScheduledContent();
      
      setConflicts([]);
      setError(null);
    } catch (err) {
      console.error('Failed to update schedule:', err);
      setError('Failed to update schedule');
    } finally {
      setDraggedItem(null);
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    try {
      await schedulingService.cancelSchedule(itemId, false);
      await loadScheduledContent();
      setSelectedItem(null);
    } catch (err) {
      console.error('Failed to delete scheduled item:', err);
      setError('Failed to delete scheduled item');
    }
  };

  const formatTime = (date: Date): string => {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const formatDate = (date: Date): string => {
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const getPlatformColor = (platform: Platform): string => {
    const colors: Record<Platform, string> = {
      twitter: 'bg-blue-500',
      instagram: 'bg-pink-500',
      facebook: 'bg-blue-600',
      youtube: 'bg-red-500',
    };
    return colors[platform] || 'bg-gray-500';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-lg">Loading calendar...</div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800 text-sm">{error}</p>
          {conflicts.length > 0 && (
            <div className="mt-2 space-y-1">
              {conflicts.map(conflict => (
                <div key={conflict.id} className="text-xs text-red-700">
                  • {formatTime(conflict.publishTime)} - {conflict.content}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Calendar Header */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900">{formatDate(currentDate)}</h2>
          <div className="flex gap-2">
            <button
              onClick={handlePreviousMonth}
              className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50"
            >
              Previous
            </button>
            <button
              onClick={handleToday}
              className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50"
            >
              Today
            </button>
            <button
              onClick={handleNextMonth}
              className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50"
            >
              Next
            </button>
          </div>
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1">
          {/* Day headers */}
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <div key={day} className="text-center text-sm font-semibold text-gray-700 py-2">
              {day}
            </div>
          ))}

          {/* Calendar days */}
          {calendarDays.map((day, index) => (
            <div
              key={index}
              onClick={() => day.isCurrentMonth && handleDateClick(day.date)}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(day.date, e)}
              className={`
                min-h-24 p-2 border border-gray-200 rounded
                ${day.isCurrentMonth ? 'bg-white cursor-pointer hover:bg-gray-50' : 'bg-gray-100'}
                ${day.date.toDateString() === new Date().toDateString() ? 'ring-2 ring-blue-500' : ''}
              `}
            >
              <div className={`text-sm font-medium mb-1 ${day.isCurrentMonth ? 'text-gray-900' : 'text-gray-400'}`}>
                {day.date.getDate()}
              </div>

              {/* Scheduled items */}
              <div className="space-y-1">
                {day.scheduledItems.slice(0, 3).map(item => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={(e) => handleDragStart(item, e)}
                    onClick={(e) => handleItemClick(item, e)}
                    className="text-xs p-1 bg-blue-100 text-blue-800 rounded cursor-move hover:bg-blue-200 truncate"
                  >
                    <div className="flex items-center gap-1">
                      <span className="font-medium">{formatTime(item.publishTime)}</span>
                      <div className="flex gap-0.5">
                        {item.platforms.map(platform => (
                          <div
                            key={platform}
                            className={`w-2 h-2 rounded-full ${getPlatformColor(platform)}`}
                            title={platform}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="truncate">{item.content.substring(0, 30)}</div>
                  </div>
                ))}
                {day.scheduledItems.length > 3 && (
                  <div className="text-xs text-gray-600 text-center">
                    +{day.scheduledItems.length - 3} more
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Selected Item Preview */}
      {selectedItem && (
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Scheduled Content Preview</h3>
            <button
              onClick={() => setSelectedItem(null)}
              className="text-gray-500 hover:text-gray-700"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <span className="text-sm font-medium text-gray-700">Publish Time:</span>
              <span className="ml-2 text-sm text-gray-900">
                {selectedItem.publishTime.toLocaleString()}
              </span>
            </div>

            <div>
              <span className="text-sm font-medium text-gray-700">Platforms:</span>
              <div className="flex gap-2 mt-1">
                {selectedItem.platforms.map(platform => (
                  <span
                    key={platform}
                    className="px-2 py-1 text-xs bg-gray-100 text-gray-800 rounded capitalize"
                  >
                    {platform}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <span className="text-sm font-medium text-gray-700">Content:</span>
              <p className="mt-1 text-sm text-gray-900 whitespace-pre-wrap">{selectedItem.content}</p>
            </div>

            {selectedItem.hashtags.length > 0 && (
              <div>
                <span className="text-sm font-medium text-gray-700">Hashtags:</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {selectedItem.hashtags.map((tag, index) => (
                    <span key={index} className="text-sm text-blue-600">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => handleDeleteItem(selectedItem.id)}
                className="px-4 py-2 text-sm text-white bg-red-600 rounded hover:bg-red-700"
              >
                Delete
              </button>
              <button
                onClick={() => setSelectedItem(null)}
                className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
