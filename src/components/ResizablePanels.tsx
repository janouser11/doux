'use client';

import React from 'react';
import { useResizablePanels } from '@/hooks/useResizablePanels';

interface ResizablePanelsProps {
  leftPanel: React.ReactNode;
  rightPanel: React.ReactNode;
  defaultLeftWidth?: number;
  minLeftWidth?: number;
  maxLeftWidth?: number;
  storageKey?: string;
  onResize?: (leftWidth: number) => void;
  className?: string;
}

export default function ResizablePanels({
  leftPanel,
  rightPanel,
  defaultLeftWidth = 60,
  minLeftWidth = 25,
  maxLeftWidth = 75,
  storageKey = 'resizable-panels-width',
  onResize,
  className = '',
}: ResizablePanelsProps) {
  const { leftWidth, rightWidth, isDragging, handleMouseDown, resizeHandleRef } =
    useResizablePanels({
      defaultLeftWidth,
      minLeftWidth,
      maxLeftWidth,
      storageKey,
      onResize,
    });

  return (
    <div
      className={`flex h-full ${className}`}
      style={
        {
          '--left-panel-width': `${leftWidth}%`,
          '--right-panel-width': `${rightWidth}%`,
        } as React.CSSProperties
      }
    >
      {/* Left Panel */}
      <div className="relative h-full overflow-hidden" style={{ width: 'var(--left-panel-width)' }}>
        {leftPanel}
      </div>

      {/* Resize Handle */}
      <div
        ref={resizeHandleRef}
        className={`resize-handle ${isDragging ? 'dragging' : ''}`}
        onMouseDown={handleMouseDown}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize panels"
        aria-valuenow={Math.round(leftWidth)}
        aria-valuemin={minLeftWidth}
        aria-valuemax={maxLeftWidth}
        tabIndex={0}
      />

      {/* Right Panel */}
      <div
        className="relative h-full overflow-hidden"
        style={{ width: 'var(--right-panel-width)' }}
      >
        {rightPanel}
      </div>
    </div>
  );
}
