'use client';

import { useState, useEffect } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { ChatInterfaceWithCredits as ChatInterface } from '@/components/chat/ChatInterfaceWithCredits';
import { TasksView } from '@/components/tasks/TasksView';
import { PWAInstallPrompt } from '@/components/PWAInstallPrompt';
import { OfflineIndicator } from '@/components/OfflineIndicator';
import { useTasks } from '@/hooks/useTasks';
import { Session } from 'next-auth';
import ResizablePanels from '@/components/ResizablePanels';

interface HomeClientProps {
  session: Session;
}

export function HomeClient({ session }: HomeClientProps) {
  const taskState = useTasks();
  const [currentTab, setCurrentTab] = useState<'chat' | 'tasks'>('chat');
  const [isMobile, setIsMobile] = useState(false);

  // Detect mobile/tablet breakpoint
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024); // lg breakpoint
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Tab state is managed purely by user interaction
  // No pathname dependency - this preserves chat state

  const handleTabChange = (tab: 'chat' | 'tasks') => {
    setCurrentTab(tab);
  };

  return (
    <>
      <OfflineIndicator />
      <AppLayout session={session} currentTab={currentTab} onTabChange={handleTabChange}>
        {/* Main Layout Container */}
        <div className="max-w-none mx-auto px-4 sm:px-6 lg:px-16 xl:px-32 py-4 lg:py-6 h-[calc(100%-1rem)] lg:h-[calc(100%-1.5rem)]">
          {/* Desktop: Split view with resizable panels */}
          {!isMobile && (
            <ResizablePanels
              leftPanel={
                <div className="rounded-2xl shadow-md bg-gray-800 p-6 flex flex-col h-full ring-1 ring-gray-700/60 overflow-hidden">
                  <ChatInterface onTaskOperation={taskState.refreshTasks} />
                </div>
              }
              rightPanel={
                <div className="rounded-2xl shadow-md bg-gray-800 p-6 h-full ring-1 ring-gray-700/60 flex flex-col min-h-0">
                  <TasksView
                    tasks={taskState.tasks}
                    isLoading={taskState.isLoading}
                    error={taskState.error}
                    onRefresh={taskState.refreshTasks}
                    onUpdate={taskState.updateTask}
                    onDelete={taskState.removeTask}
                  />
                </div>
              }
              defaultLeftWidth={65}
              minLeftWidth={30}
              maxLeftWidth={70}
              storageKey="doux-panel-sizes"
              className="h-full gap-6 lg:gap-8"
            />
          )}

          {/* Mobile: Tab-based single view */}
          {isMobile && (
            <div className="h-full">
              {/* Always render both components but control visibility to preserve state */}
              <div
                className={`rounded-2xl shadow-md bg-gray-800 p-4 md:p-6 flex flex-col h-full ring-1 ring-gray-700/60 overflow-hidden ${currentTab === 'chat' ? '' : 'hidden'}`}
              >
                <ChatInterface onTaskOperation={taskState.refreshTasks} />
              </div>

              <div
                className={`rounded-2xl shadow-md bg-gray-800 p-4 md:p-6 h-full ring-1 ring-gray-700/60 flex flex-col min-h-0 ${currentTab === 'tasks' ? '' : 'hidden'}`}
              >
                <TasksView
                  tasks={taskState.tasks}
                  isLoading={taskState.isLoading}
                  error={taskState.error}
                  onRefresh={taskState.refreshTasks}
                  onUpdate={taskState.updateTask}
                  onDelete={taskState.removeTask}
                />
              </div>
            </div>
          )}
        </div>

        {/* PWA Install Prompt */}
        <PWAInstallPrompt />
      </AppLayout>
    </>
  );
}
