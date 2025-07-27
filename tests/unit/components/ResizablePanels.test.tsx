import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ResizablePanels from '@/components/ResizablePanels';
import '@testing-library/jest-dom';

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', { value: mockLocalStorage });

describe('ResizablePanels', () => {
  const leftPanel = <div data-testid="left-panel">Left Panel</div>;
  const rightPanel = <div data-testid="right-panel">Right Panel</div>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
  });

  it('renders both panels', () => {
    render(<ResizablePanels leftPanel={leftPanel} rightPanel={rightPanel} />);

    expect(screen.getByTestId('left-panel')).toBeInTheDocument();
    expect(screen.getByTestId('right-panel')).toBeInTheDocument();
  });

  it('renders resize handle with correct ARIA attributes', () => {
    render(
      <ResizablePanels
        leftPanel={leftPanel}
        rightPanel={rightPanel}
        defaultLeftWidth={60}
        minLeftWidth={25}
        maxLeftWidth={75}
      />
    );

    const handle = screen.getByRole('separator');
    expect(handle).toHaveAttribute('aria-orientation', 'vertical');
    expect(handle).toHaveAttribute('aria-label', 'Resize panels');
    expect(handle).toHaveAttribute('aria-valuenow', '60');
    expect(handle).toHaveAttribute('aria-valuemin', '25');
    expect(handle).toHaveAttribute('aria-valuemax', '75');
  });

  it('applies default width styles', () => {
    const { container } = render(
      <ResizablePanels leftPanel={leftPanel} rightPanel={rightPanel} defaultLeftWidth={60} />
    );

    const resizableContainer = container.firstChild as HTMLElement;
    expect(resizableContainer.style.getPropertyValue('--left-panel-width')).toBe('60%');
    expect(resizableContainer.style.getPropertyValue('--right-panel-width')).toBe('40%');
  });

  it('loads saved width from localStorage', () => {
    mockLocalStorage.getItem.mockReturnValue(
      JSON.stringify({
        leftPanelWidth: 45,
        savedAt: Date.now(),
        windowWidth: window.innerWidth,
      })
    );

    const { container } = render(
      <ResizablePanels leftPanel={leftPanel} rightPanel={rightPanel} storageKey="test-panels" />
    );

    expect(mockLocalStorage.getItem).toHaveBeenCalledWith('test-panels');
    const resizableContainer = container.firstChild as HTMLElement;
    expect(resizableContainer.style.getPropertyValue('--left-panel-width')).toBe('45%');
  });

  it('respects min and max width constraints when loading from localStorage', () => {
    mockLocalStorage.getItem.mockReturnValue(
      JSON.stringify({
        leftPanelWidth: 90, // Above max
        savedAt: Date.now(),
        windowWidth: window.innerWidth,
      })
    );

    const { container } = render(
      <ResizablePanels
        leftPanel={leftPanel}
        rightPanel={rightPanel}
        minLeftWidth={30}
        maxLeftWidth={70}
        defaultLeftWidth={50}
        storageKey="test-panels"
      />
    );

    // Should fall back to default when saved value is out of bounds
    const resizableContainer = container.firstChild as HTMLElement;
    expect(resizableContainer.style.getPropertyValue('--left-panel-width')).toBe('50%');
  });

  it('handles mouse drag to resize panels', async () => {
    const onResize = jest.fn();
    const { container } = render(
      <ResizablePanels
        leftPanel={leftPanel}
        rightPanel={rightPanel}
        defaultLeftWidth={50}
        onResize={onResize}
      />
    );

    const handle = screen.getByRole('separator');
    const resizableContainer = container.firstChild as HTMLElement;

    // Mock container dimensions
    Object.defineProperty(resizableContainer, 'getBoundingClientRect', {
      value: () => ({ width: 1000, left: 0 }),
      configurable: true,
    });

    // Start drag
    fireEvent.mouseDown(handle, { clientX: 500 });

    // Move mouse
    fireEvent.mouseMove(document, { clientX: 600 });

    await waitFor(() => {
      expect(onResize).toHaveBeenCalledWith(expect.any(Number));
    });

    // End drag
    fireEvent.mouseUp(document);

    // Check that localStorage was updated
    await waitFor(() => {
      expect(mockLocalStorage.setItem).toHaveBeenCalled();
    });
  });

  it('applies dragging class during resize', () => {
    render(<ResizablePanels leftPanel={leftPanel} rightPanel={rightPanel} />);

    const handle = screen.getByRole('separator');

    expect(handle).not.toHaveClass('dragging');

    fireEvent.mouseDown(handle, { clientX: 500 });
    expect(handle).toHaveClass('dragging');

    fireEvent.mouseUp(document);
    expect(handle).not.toHaveClass('dragging');
  });

  it('prevents default on mousedown', () => {
    render(<ResizablePanels leftPanel={leftPanel} rightPanel={rightPanel} />);

    const handle = screen.getByRole('separator');
    const mouseDownEvent = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
      clientX: 500,
    });

    const preventDefault = jest.spyOn(mouseDownEvent, 'preventDefault');
    handle.dispatchEvent(mouseDownEvent);

    expect(preventDefault).toHaveBeenCalled();
  });

  it('cleans up event listeners on unmount', () => {
    const removeEventListenerSpy = jest.spyOn(document, 'removeEventListener');

    const { unmount } = render(<ResizablePanels leftPanel={leftPanel} rightPanel={rightPanel} />);

    const handle = screen.getByRole('separator');
    fireEvent.mouseDown(handle, { clientX: 500 });

    unmount();

    expect(removeEventListenerSpy).toHaveBeenCalledWith('mousemove', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('mouseup', expect.any(Function));
  });
});
