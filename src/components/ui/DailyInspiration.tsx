/**
 * Daily Inspiration Component
 *
 * Displays motivational quotes and Yoda wisdom throughout the app
 * to keep users motivated and engaged with their tasks.
 */

import { useState, useEffect } from 'react';
import { Target, Sparkles, Rocket, Star, CheckCircle, BookOpen, Zap } from 'lucide-react';

// Motivational quotes database with Yoda wisdom and inspirational content
const inspirationalQuotes = [
  {
    text: "Today's focus shapes tomorrow's success.",
    type: 'daily' as const,
    icon: Target,
  },
  {
    text: 'Every completed task is progress.',
    type: 'daily' as const,
    icon: Sparkles,
  },
  {
    text: 'Small steps lead to big achievements.',
    type: 'daily' as const,
    icon: Rocket,
  },
  {
    text: 'Strong with the Force you are, when organized you become.',
    type: 'yoda' as const,
    icon: Star,
  },
  {
    text: 'Accomplished much, you have. Proud, you should be.',
    type: 'yoda' as const,
    icon: CheckCircle,
  },
  {
    text: 'Much to learn, you still have. Continue, you must.',
    type: 'yoda' as const,
    icon: BookOpen,
  },
  {
    text: 'Stay focused on what matters most.',
    type: 'motivation' as const,
    icon: Target,
  },
  {
    text: "Keep going - you've got this!",
    type: 'motivation' as const,
    icon: Zap,
  },
  {
    text: 'Keep pushing forward.',
    type: 'motivation' as const,
    icon: Rocket,
  },
];

interface DailyInspirationProps {
  type?: 'header' | 'completion' | 'daily';
  className?: string;
}

function getDailyInspiration(type: 'header' | 'completion' | 'daily') {
  const today = new Date().toDateString();
  const seed = today.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);

  let filteredQuotes = inspirationalQuotes;

  if (type === 'completion') {
    // Show Yoda wisdom for task completion
    filteredQuotes = inspirationalQuotes.filter((q) => q.type === 'yoda');
  } else if (type === 'daily') {
    // Show daily motivation
    filteredQuotes = inspirationalQuotes.filter((q) => q.type === 'daily');
  } else {
    // Header can show any motivational content
    filteredQuotes = inspirationalQuotes.filter(
      (q) => q.type === 'motivation' || q.type === 'daily'
    );
  }

  const index = seed % filteredQuotes.length;
  return filteredQuotes[index];
}

export function DailyInspiration({ type = 'header', className = '' }: DailyInspirationProps) {
  const [inspiration, setInspiration] = useState<(typeof inspirationalQuotes)[0] | null>(null);

  useEffect(() => {
    setInspiration(getDailyInspiration(type));
  }, [type]);

  if (!inspiration) return null;

  const baseClasses = 'flex items-center text-sm lg:text-base';
  const typeClasses = {
    header: 'text-gray-600 dark:text-gray-300 opacity-75',
    completion: 'text-green-600 dark:text-green-400 font-medium',
    daily: 'text-blue-600 dark:text-blue-400',
  };

  const IconComponent = inspiration.icon;

  return (
    <div className={`${baseClasses} ${typeClasses[type]} ${className}`}>
      <IconComponent className="mr-3 w-5 h-5 lg:w-6 lg:h-6" aria-hidden="true" />
      <span className="italic">{inspiration.text}</span>
    </div>
  );
}

// Export the quote getter for testing
export { getDailyInspiration, inspirationalQuotes };
