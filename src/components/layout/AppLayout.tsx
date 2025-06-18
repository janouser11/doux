"use client";

/**
 * AppLayout - Main application layout component
 * Provides responsive layout with chat-first design and mobile tab navigation
 * Meets WCAG AAA accessibility standards
 */

import { useState, useEffect, useRef } from "react";
import { Session } from "next-auth";
import { signOut } from "next-auth/react";
import {
  MessageCircle,
  Quote,
  User,
  ChevronDown,
  CreditCard,
  LogOut,
  CheckSquare,
} from "lucide-react";
import { DailyRequestDisplay } from "@/components/ui/DailyRequestDisplay";
import { FeedbackModal } from "@/components/ui/FeedbackModal";
import { DailyInspiration } from "@/components/ui/DailyInspiration";
import { formatVersionForDisplay } from "@/lib/version-formatter";

interface AppLayoutProps {
  children: React.ReactNode;
  session: Session;
  currentTab?: "chat" | "tasks";
  onTabChange?: (tab: "chat" | "tasks") => void;
}

export function AppLayout({
  children,
  session,
  currentTab = "chat",
  onTabChange,
}: AppLayoutProps) {
  const [isMobile, setIsMobile] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Detect mobile/tablet breakpoint
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024); // lg breakpoint
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Initialize to chat tab (no pathname dependency)
  // Tab state is now managed purely by user interaction

  // Handle click outside dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setShowUserDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleTabChange = (tab: "chat" | "tasks") => {
    onTabChange?.(tab);
    // Pure state-based tab switching - no router navigation
    // This preserves component state across tab switches
  };

  return (
    <div
      className="min-h-screen h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 flex flex-col overflow-hidden"
      style={{ lineHeight: "1.6" }}
    >
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-none xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-12">
          <div className="flex justify-between items-center h-14 sm:h-16 lg:h-18">
            {/* Left side - Logo and Version */}
            <div className="flex items-center space-x-2 sm:space-x-3 flex-1">
              <h1 className="text-lg sm:text-xl lg:text-2xl xl:text-3xl font-bold text-gray-900 dark:text-gray-100">
                Doux
              </h1>
              {/* Version - Always visible, styled for each breakpoint */}
              <span className="inline-flex px-1.5 py-0.5 sm:px-2 text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-full">
                {(() => {
                  // Get version from env var, or fallback to package.json version
                  let version = process.env.NEXT_PUBLIC_APP_VERSION;

                  // In development/test, fallback to package.json if env var not set
                  if (
                    !version &&
                    (process.env.NODE_ENV === "development" ||
                      process.env.NODE_ENV === "test")
                  ) {
                    try {
                      // This will be replaced at build time with the actual version
                      version = require("../../../package.json").version;
                    } catch {
                      version = "1.0.0";
                    }
                  } else if (!version) {
                    version = "1.0.0"; // Final fallback
                  }

                  return formatVersionForDisplay(
                    version || "1.0.0",
                    process.env.NODE_ENV || "production"
                  );
                })()}
              </span>
            </div>

            {/* Center - Quote (Desktop only) */}
            <div className="hidden xl:flex items-center justify-center flex-1">
              <div className="flex items-center space-x-2 text-gray-500 dark:text-gray-400 italic text-sm">
                <Quote className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                <div className="text-center">
                  <span>
                    &ldquo;The future depends on what you do today.&rdquo;
                  </span>
                  <span className="block text-xs mt-0.5 text-gray-400 dark:text-gray-500 not-italic">
                    — Mahatma Gandhi
                  </span>
                </div>
              </div>
            </div>

            {/* Right side - Actions and User Menu */}
            <div className="flex items-center justify-end space-x-2 sm:space-x-3 flex-1">
              {/* Daily Requests Display - Hidden on mobile, shown on tablet+ */}
              <div className="hidden md:block">
                <DailyRequestDisplay tenantId={session.user.tenant_id} />
              </div>

              {/* Feedback Button */}
              <button
                onClick={() => setShowFeedbackModal(true)}
                className="p-2 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                title="Send Feedback"
                aria-label="Send Feedback"
              >
                <MessageCircle className="w-5 h-5" />
              </button>

              {/* User Dropdown Menu */}
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setShowUserDropdown(!showUserDropdown)}
                  className="flex items-center space-x-2 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                  aria-expanded={showUserDropdown}
                  aria-haspopup="true"
                  id="user-menu-button"
                >
                  <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center overflow-hidden">
                    {session.user.image ? (
                      <img
                        src={session.user.image}
                        alt={session.user.name || "User"}
                        className="w-8 h-8 rounded-full object-cover"
                        crossOrigin="anonymous"
                        referrerPolicy="no-referrer"
                        style={{ display: 'block' }}
                        onLoad={(e) => {
                          console.log('Header avatar image loaded successfully:', session.user.image);
                          const target = e.target as HTMLImageElement;
                          target.style.display = "block";
                          const fallbackDiv =
                            target.parentElement?.querySelector(
                              ".avatar-fallback"
                            ) as HTMLElement;
                          if (fallbackDiv) {
                            fallbackDiv.style.display = "none";
                          }
                        }}
                        onError={(e) => {
                          console.warn('Header avatar image failed to load:', session.user.image);
                          const target = e.target as HTMLImageElement;
                          target.style.display = "none";
                          const fallbackDiv =
                            target.parentElement?.querySelector(
                              ".avatar-fallback"
                            ) as HTMLElement;
                          if (fallbackDiv) {
                            fallbackDiv.style.display = "flex";
                          }
                        }}
                      />
                    ) : null}
                    <div
                      className={`avatar-fallback w-full h-full flex items-center justify-center ${
                        session.user.image ? "hidden" : ""
                      }`}
                    >
                      <User className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                    </div>
                  </div>
                  <div className="hidden sm:flex flex-col text-left">
                    <span className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate max-w-32">
                      {session.user.name}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-32">
                      {session.user.email}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-gray-500 dark:text-gray-400 transition-transform ${
                      showUserDropdown ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Dropdown Menu */}
                {showUserDropdown && (
                  <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-2 z-50">
                    {/* User Info Section */}
                    <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center overflow-hidden">
                          {session.user.image ? (
                            <img
                              src={session.user.image}
                              alt={session.user.name || "User"}
                              className="w-10 h-10 rounded-full object-cover"
                              onError={(e) => {
                                console.warn('Avatar image failed to load:', session.user.image);
                                const target = e.target as HTMLImageElement;
                                target.style.display = "none";
                                const fallbackDiv = target.parentElement?.querySelector(".avatar-fallback-dropdown") as HTMLElement;
                                if (fallbackDiv) {
                                  fallbackDiv.style.display = "flex";
                                }
                              }}
                            />
                          ) : null}
                          <div
                            className={`avatar-fallback-dropdown w-full h-full flex items-center justify-center ${
                              session.user.image ? "hidden" : ""
                            }`}
                          >
                            <User className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                            {session.user.name}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                            {session.user.email}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Daily Requests Section - Always visible in dropdown */}
                    <div className="px-4 py-2 border-b border-gray-200 dark:border-gray-700">
                      <div className="flex items-center space-x-2 text-sm">
                        <CreditCard className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                        <span className="text-gray-700 dark:text-gray-300">
                          Credit:
                        </span>
                        <DailyRequestDisplay
                          tenantId={session.user.tenant_id}
                        />
                      </div>
                    </div>

                    {/* Actions */}
                    <button
                      onClick={() => {
                        signOut({ callbackUrl: "/auth/signin" });
                        setShowUserDropdown(false);
                      }}
                      className="w-full flex items-center space-x-2 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile/Tablet Navigation */}
      {isMobile && (
        <nav
          className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700"
          role="tablist"
          aria-label="Main navigation"
        >
          <div className="px-4 sm:px-6">
            <div className="flex h-12 sm:h-14">
              <button
                className={`flex-1 min-h-[48px] px-4 text-sm sm:text-base font-medium rounded-t-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                  currentTab === "chat"
                    ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 border-b-2 border-blue-500 shadow-sm"
                    : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700/30 border-b-2 border-transparent"
                }`}
                onClick={() => handleTabChange("chat")}
                role="tab"
                aria-selected={currentTab === "chat"}
                aria-controls="chat-panel"
                id="chat-tab"
              >
                <div className="flex items-center justify-center space-x-2">
                  <MessageCircle className="w-4 h-4" />
                  <span>Chat</span>
                </div>
              </button>
              <button
                className={`flex-1 min-h-[48px] px-4 text-sm sm:text-base font-medium rounded-t-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                  currentTab === "tasks"
                    ? "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 border-b-2 border-blue-500 shadow-sm"
                    : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700/30 border-b-2 border-transparent"
                }`}
                onClick={() => handleTabChange("tasks")}
                role="tab"
                aria-selected={currentTab === "tasks"}
                aria-controls="tasks-panel"
                id="tasks-tab"
              >
                <div className="flex items-center justify-center space-x-2">
                  <CheckSquare className="w-4 h-4" />
                  <span>Tasks</span>
                </div>
              </button>
            </div>
          </div>
        </nav>
      )}

      {/* Main Content */}
      <main
        className={`flex-1 overflow-hidden bg-gray-50 dark:bg-gray-900 ${
          isMobile
            ? "h-[calc(100vh-6.5rem)] sm:h-[calc(100vh-7.5rem)]"
            : "h-[calc(100vh-4rem)] lg:h-[calc(100vh-4.5rem)] xl:h-[calc(100vh-6rem)]"
        }`}
      >
        <div className="h-full">
          {children}

          {/* Hidden Yoda Wisdom for Task Completion States */}
          <div className="hidden">
            <DailyInspiration type="completion" />
          </div>
        </div>
      </main>

      {/* Feedback Modal */}
      <FeedbackModal
        isOpen={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
      />
    </div>
  );
}

// Export for backward compatibility
export default AppLayout;
