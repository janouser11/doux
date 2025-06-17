"use client";

import { AppLayout } from "@/components/layout/AppLayout";
import { ChatInterface } from "@/components/chat/ChatInterface";
import { TasksView } from "@/components/tasks/TasksView";
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { useTasks } from "@/hooks/useTasks";
import { Session } from "next-auth";

interface HomeClientProps {
  session: Session;
}

export function HomeClient({ session }: HomeClientProps) {
  const taskState = useTasks();

  return (
    <>
      <OfflineIndicator />
      <AppLayout session={session}>
        {/* Main Layout Container */}
        <div className="max-w-none mx-auto px-16 lg:px-32 py-4 lg:py-6 h-[calc(100%-1rem)] lg:h-[calc(100%-1.5rem)]">
          <div className="grid grid-cols-1 md:grid-cols-[3fr_2fr] gap-6 md:gap-8 h-full">
            {/* Task Assistant Panel */}
            <div className="rounded-2xl shadow-md bg-gray-800 p-6 flex flex-col h-full ring-1 ring-gray-700/60 overflow-hidden">
              <ChatInterface onTaskOperation={taskState.refreshTasks} />
            </div>

            {/* Your Tasks Panel */}
            <div className="rounded-2xl shadow-md bg-gray-800 p-6 h-full ring-1 ring-gray-700/60 overflow-hidden">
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
        </div>

        {/* PWA Install Prompt */}
        <PWAInstallPrompt />
      </AppLayout>
    </>
  );
}
