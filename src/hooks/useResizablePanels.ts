import { useState, useRef, useCallback, useEffect } from 'react';

interface UseResizablePanelsOptions {
  defaultLeftWidth?: number;
  minLeftWidth?: number;
  maxLeftWidth?: number;
  storageKey?: string;
  onResize?: (leftWidth: number) => void;
}

interface UseResizablePanelsReturn {
  leftWidth: number;
  rightWidth: number;
  isDragging: boolean;
  handleMouseDown: (e: React.MouseEvent) => void;
  resetToDefault: () => void;
  resizeHandleRef: React.RefObject<HTMLDivElement>;
}

export function useResizablePanels({
  defaultLeftWidth = 60,
  minLeftWidth = 25,
  maxLeftWidth = 75,
  storageKey,
  onResize,
}: UseResizablePanelsOptions = {}): UseResizablePanelsReturn {
  const resizeHandleRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [leftPanelWidth, setLeftPanelWidth] = useState(() => {
    if (storageKey && typeof window !== 'undefined') {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          const width = parsed.leftPanelWidth;
          if (width >= minLeftWidth && width <= maxLeftWidth) {
            return width;
          }
        } catch {
          // Invalid data, use default
        }
      }
    }
    return defaultLeftWidth;
  });

  const dragStartX = useRef(0);
  const dragStartWidth = useRef(0);
  const lastSaveTime = useRef(0);

  // Calculate right panel width
  const rightWidth = 100 - leftPanelWidth;

  // Save to localStorage with debouncing
  const saveToStorage = useCallback(
    (width: number) => {
      if (!storageKey) return;

      const now = Date.now();
      if (now - lastSaveTime.current < 500) return; // Debounce 500ms

      lastSaveTime.current = now;
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          leftPanelWidth: width,
          savedAt: now,
          windowWidth: window.innerWidth,
        })
      );
    },
    [storageKey]
  );

  // Handle mouse move with throttling
  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!containerRef.current) return;

      const containerRect = containerRef.current.getBoundingClientRect();
      const containerWidth = containerRect.width;
      const deltaX = e.clientX - dragStartX.current;
      const deltaPercent = (deltaX / containerWidth) * 100;
      const newWidth = dragStartWidth.current + deltaPercent;

      // Clamp within bounds
      const clampedWidth = Math.max(minLeftWidth, Math.min(maxLeftWidth, newWidth));

      setLeftPanelWidth(clampedWidth);
      onResize?.(clampedWidth);
    },
    [minLeftWidth, maxLeftWidth, onResize]
  );

  // Handle mouse up
  const handleMouseUp = useCallback(
    (e: MouseEvent) => {
      setIsDragging(false);
      saveToStorage(leftPanelWidth);
    },
    [leftPanelWidth, saveToStorage]
  );

  // Handle mouse down on resize handle
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();

      // Find the container element
      const container = resizeHandleRef.current?.parentElement;
      if (!container) return;

      containerRef.current = container;
      dragStartX.current = e.clientX;
      dragStartWidth.current = leftPanelWidth;
      setIsDragging(true);
    },
    [leftPanelWidth]
  );

  // Reset to default width
  const resetToDefault = useCallback(() => {
    setLeftPanelWidth(defaultLeftWidth);
    onResize?.(defaultLeftWidth);
    saveToStorage(defaultLeftWidth);
  }, [defaultLeftWidth, onResize, saveToStorage]);

  // Set up and clean up event listeners
  useEffect(() => {
    if (!isDragging) return;

    // Throttle mouse move events for performance
    let frameId: number | null = null;
    const throttledMouseMove = (e: MouseEvent) => {
      if (frameId) return;
      frameId = requestAnimationFrame(() => {
        handleMouseMove(e);
        frameId = null;
      });
    };

    document.addEventListener('mousemove', throttledMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    return () => {
      document.removeEventListener('mousemove', throttledMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  return {
    leftWidth: leftPanelWidth,
    rightWidth,
    isDragging,
    handleMouseDown,
    resetToDefault,
    resizeHandleRef: resizeHandleRef as React.RefObject<HTMLDivElement>,
  };
}
