import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import App from '../App';

beforeAll(() => {
  // Mock ResizeObserver for Recharts ResponsiveContainer in jsdom
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
});

describe('Damini Landing Page', () => {
  it('renders core editorial sections and non-accusatory framing', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: /your electricity usage\.\s*finally understood\./i })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: /ai should explain itself\./i })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: /suspicious does not\s*mean proven\./i })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: /built around the realities of household electricity in bangladesh\./i })
    ).toBeInTheDocument();

    // Verify local electricity & Bangladesh photography assets are rendered
    const imgSrcs = Array.from(document.querySelectorAll('img')).map((img) => img.getAttribute('src'));
    expect(imgSrcs).toContain('/assets/smart-meter.jpg');
    expect(imgSrcs).toContain('/assets/electrical-panel.jpg');
    expect(imgSrcs).toContain('/assets/home-living.jpg');
    expect(imgSrcs).toContain('/assets/substation-grid.jpg');
    expect(imgSrcs).toContain('/assets/electrician-check.jpg');
    expect(imgSrcs).toContain('/assets/power-lines.jpg');
    expect(imgSrcs).toContain('/assets/solar-home.jpg');
    expect(imgSrcs).toContain('/assets/dhaka-city.jpg');
    expect(imgSrcs).toContain('/assets/grid-pylon.jpg');

    // Navbar starts borderless (data-scrolled="false") at top of page
    const header = document.querySelector('header');
    expect(header).toHaveAttribute('data-scrolled', 'false');

    // Verify no forbidden accusatory phrases appear anywhere
    const bodyText = document.body.textContent ?? '';
    expect(bodyText).not.toMatch(/electricity thief detected/i);
    expect(bodyText).not.toMatch(/your neighbor is stealing/i);
    expect(bodyText).not.toMatch(/confirmed electricity theft/i);
  });

  it('switches interactive showcase scenario tabs accurately', () => {
    render(<App />);

    const normalTab = screen.getByRole('tab', { name: /normal household/i });
    fireEvent.click(normalTab);

    expect(normalTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getAllByText(/normal consumption pattern/i).length).toBeGreaterThan(0);
  });

  it('toggles FAQ accordion items smoothly', () => {
    render(<App />);

    const questionBtn = screen.getByRole('button', {
      name: /does damini confirm electricity theft\?/i,
    });
    expect(questionBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(questionBtn);
    expect(questionBtn).toHaveAttribute('aria-expanded', 'true');
  });

  it('opens and closes footer product information dialog', () => {
    render(<App />);

    const privacyBtn = screen.getByRole('button', { name: /data & privacy/i });
    fireEvent.click(privacyBtn);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/data & privacy scope/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /close modal/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('navigates to the About page and renders ML pipeline details', () => {
    render(<App />);

    const aboutLinks = screen.getAllByRole('link', { name: /about/i });
    fireEvent.click(aboutLinks[0]);

    expect(
      screen.getByRole('heading', { level: 1, name: /explainable ai built for consumer trust\./i })
    ).toBeInTheDocument();
    expect(screen.getByText(/tuned xgbclassifier/i)).toBeInTheDocument();
  });
});
