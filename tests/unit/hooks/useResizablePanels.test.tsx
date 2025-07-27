import { renderHook, act } from '@testing-library/react';
import { useResizablePanels } from '@/hooks/useResizablePanels';

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', { value: mockLocalStorage });

// Mock requestAnimationFrame
global.requestAnimationFrame = (cb: FrameRequestCallback) => {
  cb(0);
  return 0;
};
global.cancelAnimationFrame = jest.fn();

describe('useResizablePanels', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
  });

  it('initializes with default values', () => {
    const { result } = renderHook(() => useResizablePanels());

    expect(result.current.leftWidth).toBe(60);
    expect(result.current.rightWidth).toBe(40);
    expect(result.current.isDragging).toBe(false);
  });

  it('initializes with custom default values', () => {
    const { result } = renderHook(() => useResizablePanels({ defaultLeftWidth: 70 }));

    expect(result.current.leftWidth).toBe(70);
    expect(result.current.rightWidth).toBe(30);
  });

  it('loads initial width from localStorage', () => {
    mockLocalStorage.getItem.mockReturnValue(
      JSON.stringify({
        leftPanelWidth: 45,
        savedAt: Date.now(),
        windowWidth: window.innerWidth,
      })
    );

    const { result } = renderHook(() => useResizablePanels({ storageKey: 'test-key' }));

    expect(mockLocalStorage.getItem).toHaveBeenCalledWith('test-key');
    expect(result.current.leftWidth).toBe(45);
  });

  it('validates localStorage values against constraints', () => {
    mockLocalStorage.getItem.mockReturnValue(
      JSON.stringify({
        leftPanelWidth: 10, // Below minimum
        savedAt: Date.now(),
        windowWidth: window.innerWidth,
      })
    );

    const { result } = renderHook(() =>
      useResizablePanels({
        storageKey: 'test-key',
        minLeftWidth: 25,
        defaultLeftWidth: 50,
      })
    );

    // Should use default when saved value is invalid
    expect(result.current.leftWidth).toBe(50);
  });

  it('handles invalid localStorage data gracefully', () => {
    mockLocalStorage.getItem.mockReturnValue('invalid json');

    const { result } = renderHook(() =>
      useResizablePanels({
        storageKey: 'test-key',
        defaultLeftWidth: 60,
      })
    );

    expect(result.current.leftWidth).toBe(60);
  });

  it('starts drag on handleMouseDown', () => {
    const { result } = renderHook(() => useResizablePanels());

    const mockElement = document.createElement('div');
    const mockParent = document.createElement('div');
    mockParent.appendChild(mockElement);

    result.current.resizeHandleRef.current = mockElement;

    act(() => {
      const mouseEvent = new MouseEvent('mousedown', { clientX: 500 });
      result.current.handleMouseDown(mouseEvent as React.MouseEvent);
    });

    expect(result.current.isDragging).toBe(true);
  });

  it('resets to default width', () => {
    const onResize = jest.fn();
    const { result } = renderHook(() =>
      useResizablePanels({
        defaultLeftWidth: 60,
        storageKey: 'test-key',
        onResize,
      })
    );

    // Change width first
    act(() => {
      result.current.resizeHandleRef.current = document.createElement('div');
      const parent = document.createElement('div');
      parent.appendChild(result.current.resizeHandleRef.current);

      result.current.handleMouseDown(new MouseEvent('mousedown', { clientX: 500 }) as any);
    });

    // Reset to default
    act(() => {
      result.current.resetToDefault();
    });

    expect(result.current.leftWidth).toBe(60);
    expect(onResize).toHaveBeenCalledWith(60);
    expect(mockLocalStorage.setItem).toHaveBeenCalled();
  });

  it('calculates right panel width correctly', () => {
    const { result } = renderHook(() => useResizablePanels({ defaultLeftWidth: 65 }));

    expect(result.current.leftWidth).toBe(65);
    expect(result.current.rightWidth).toBe(35);
  });

  it('cleans up event listeners when drag ends', () => {
    const removeEventListenerSpy = jest.spyOn(document, 'removeEventListener');
    const { result, unmount } = renderHook(() => useResizablePanels());

    // Start dragging
    act(() => {
      result.current.resizeHandleRef.current = document.createElement('div');
      const parent = document.createElement('div');
      parent.appendChild(result.current.resizeHandleRef.current);

      result.current.handleMouseDown(new MouseEvent('mousedown', { clientX: 500 }) as any);
    });

    // Unmount while dragging
    unmount();

    expect(removeEventListenerSpy).toHaveBeenCalledWith('mousemove', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('mouseup', expect.any(Function));
  });

  it('debounces localStorage saves', async () => {
    jest.useFakeTimers();

    const { result } = renderHook(() => useResizablePanels({ storageKey: 'test-key' }));

    // Multiple rapid resets
    act(() => {
      result.current.resetToDefault();
    });

    act(() => {
      result.current.resetToDefault();
    });

    // Only the last save should go through after debounce
    expect(mockLocalStorage.setItem).toHaveBeenCalledTimes(1);

    jest.useRealTimers();
  });
});
