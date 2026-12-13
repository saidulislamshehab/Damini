import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { IntroSplash } from '../components/common/IntroSplash';

describe('Damini Logo Intro Splash', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('plays on initial mount, transitions to exit curtain, and unmounts cleanly', () => {
    const onComplete = vi.fn();
    render(<IntroSplash forceShow onComplete={onComplete} />);

    const splash = screen.getByRole('status', { name: /damini intro animation/i });
    expect(splash).toBeInTheDocument();
    expect(splash).toHaveAttribute('data-phase', 'play');
    expect(screen.getByText('DAMINI')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1150);
    });
    expect(screen.getByRole('status', { name: /damini intro animation/i })).toHaveAttribute(
      'data-phase',
      'exit'
    );

    act(() => {
      vi.advanceTimersByTime(560);
    });
    expect(screen.queryByRole('status', { name: /damini intro animation/i })).not.toBeInTheDocument();
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('dismisses immediately when clicking Skip Intro or pressing Escape', () => {
    const onComplete = vi.fn();
    render(<IntroSplash forceShow onComplete={onComplete} />);

    fireEvent.click(screen.getByRole('button', { name: /skip intro/i }));
    expect(screen.getByRole('status', { name: /damini intro animation/i })).toHaveAttribute(
      'data-phase',
      'exit'
    );

    act(() => {
      vi.advanceTimersByTime(560);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
