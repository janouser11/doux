/**
 * Tests for ChatInput component
 * Covers accessibility, responsive design, and functionality
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jest } from '@jest/globals';
import { ChatInput } from '@/components/chat/ChatInput';

describe('ChatInput', () => {
  const mockOnSendMessage = jest.fn();

  beforeEach(() => {
    mockOnSendMessage.mockClear();
  });

  test('renders with correct placeholder', () => {
    render(<ChatInput onSendMessage={mockOnSendMessage} placeholder="Test placeholder" />);

    const textarea = screen.getByPlaceholderText('Test placeholder');
    expect(textarea).toBeInTheDocument();
  });

  test('sends message when form is submitted', async () => {
    const user = userEvent.setup();
    render(<ChatInput onSendMessage={mockOnSendMessage} />);

    const textarea = screen.getByRole('textbox');
    const submitButton = screen.getByRole('button', { name: /send/i });

    await user.type(textarea, 'Test message');
    await user.click(submitButton);

    expect(mockOnSendMessage).toHaveBeenCalledWith('Test message');
  });

  test('clears input after sending message', async () => {
    const user = userEvent.setup();
    render(<ChatInput onSendMessage={mockOnSendMessage} />);

    const textarea = screen.getByRole('textbox');

    await user.type(textarea, 'Test message');
    await user.click(screen.getByRole('button', { name: /send/i }));

    expect(textarea).toHaveValue('');
  });

  test('sends message on Enter key press', async () => {
    const user = userEvent.setup();
    render(<ChatInput onSendMessage={mockOnSendMessage} />);

    const textarea = screen.getByRole('textbox');

    await user.type(textarea, 'Test message{enter}');

    expect(mockOnSendMessage).toHaveBeenCalledWith('Test message');
  });

  test('adds new line on Shift+Enter', async () => {
    const user = userEvent.setup();
    render(<ChatInput onSendMessage={mockOnSendMessage} />);

    const textarea = screen.getByRole('textbox');

    // Type Line 1, then Shift+Enter, then Line 2
    await user.type(textarea, 'Line 1');
    await user.keyboard('{Shift>}{Enter}{/Shift}');
    await user.type(textarea, 'Line 2');

    expect(textarea).toHaveValue('Line 1\nLine 2');
    expect(mockOnSendMessage).not.toHaveBeenCalled();
  });

  test('does not send empty messages', async () => {
    const user = userEvent.setup();
    render(<ChatInput onSendMessage={mockOnSendMessage} />);

    const submitButton = screen.getByRole('button', { name: /send/i });

    await user.click(submitButton);

    expect(mockOnSendMessage).not.toHaveBeenCalled();
  });

  test('does not send whitespace-only messages', async () => {
    const user = userEvent.setup();
    render(<ChatInput onSendMessage={mockOnSendMessage} />);

    const textarea = screen.getByRole('textbox');
    const submitButton = screen.getByRole('button', { name: /send/i });

    await user.type(textarea, '   ');
    await user.click(submitButton);

    expect(mockOnSendMessage).not.toHaveBeenCalled();
  });

  test('disables submit button when loading but keeps input enabled', () => {
    render(<ChatInput onSendMessage={mockOnSendMessage} isLoading={true} />);

    const textarea = screen.getByRole('textbox');
    const submitButton = screen.getByRole('button', { name: /send/i });

    // Input should remain enabled when loading (to allow continued typing)
    expect(textarea).not.toBeDisabled();
    // Submit button should be disabled when loading
    expect(submitButton).toBeDisabled();
  });

  test('trims message before sending', async () => {
    const user = userEvent.setup();
    render(<ChatInput onSendMessage={mockOnSendMessage} />);

    const textarea = screen.getByRole('textbox');

    await user.type(textarea, '  Test message  ');
    await user.click(screen.getByRole('button', { name: /send/i }));

    expect(mockOnSendMessage).toHaveBeenCalledWith('Test message');
  });

  test('prevents sending messages while loading via Enter key', async () => {
    const user = userEvent.setup();
    render(<ChatInput onSendMessage={mockOnSendMessage} isLoading={true} />);

    const textarea = screen.getByRole('textbox');

    await user.type(textarea, 'Test message');
    await user.keyboard('{Enter}');

    expect(mockOnSendMessage).not.toHaveBeenCalled();
  });
});
