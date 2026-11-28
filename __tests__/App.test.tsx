import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import App from '../App';

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('renders without crashing', () => {
    render(<App />);
    expect(screen.getByText(/Hazır/)).toBeInTheDocument();
  });

  it('renders with light theme by default', () => {
    render(<App />);
    const container = document.querySelector('.min-h-screen');
    expect(container).toHaveClass('bg-paper');
  });

  it('can toggle to dark theme', async () => {
    render(<App />);
    
    // Verify light mode is active
    expect(document.documentElement).not.toHaveClass('dark');
    
    // Find and click theme toggle button (Turkish: "Karanlık moda geç")
    const themeButton = screen.getByRole('button', { name: 'Karanlık moda geç' });
    themeButton.click();
    
    // After click, dark mode should be active
    await waitFor(() => {
      expect(document.documentElement).toHaveClass('dark');
    });
  });

  it('renders with initial empty markdown', () => {
    render(<App />);
    // The line count appears both on the editor head and in the footer.
    expect(screen.getAllByText(/satır/).length).toBeGreaterThan(0);
  });
});
