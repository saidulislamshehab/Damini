import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import App from '../App';

beforeAll(() => {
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

describe('Damini Multi-Page Application', () => {
  it('renders core editorial landing page sections and all 9 local assets', () => {
    window.history.pushState({}, '', '/');
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: /your electricity usage\.\s*finally understood\./i })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: /ai should explain itself\./i })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: /suspicious does not mean proven\./i })
    ).toBeInTheDocument();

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

    const bodyText = document.body.textContent ?? '';
    expect(bodyText).not.toMatch(/electricity thief detected/i);
    expect(bodyText).not.toMatch(/your neighbor is stealing/i);
    expect(bodyText).not.toMatch(/confirmed electricity theft/i);
  });

  it('navigates to /about and renders Fahmid and ML pipeline details', () => {
    window.history.pushState({}, '', '/about');
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: /explainable ai built for consumer trust\./i })
    ).toBeInTheDocument();
    expect(screen.getByText(/tuned xgbclassifier/i)).toBeInTheDocument();
    expect(screen.getByText('Fahmid')).toBeInTheDocument();
  });

  it('renders /analyze guest analyzer (manual CSV + automatic fetch) and /guide pages', () => {
    window.history.pushState({}, '', '/analyze');
    const { unmount } = render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: /upload csv or auto-fetch your meter data\./i })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /automatic fetch/i }));
    expect(screen.getByRole('button', { name: /fetch meter data & analyze/i })).toBeInTheDocument();
    unmount();

    window.history.pushState({}, '', '/guide');
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: /manual csv & automatic meter data guide\./i })
    ).toBeInTheDocument();
  });

  it('signs in through /login and renders sidebar dashboard without public navbar or footer', () => {
    window.history.pushState({}, '', '/login');
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /sign in to dashboard/i }));

    expect(
      screen.getByRole('heading', { level: 1, name: /welcome, rahim\. energy overview\./i })
    ).toBeInTheDocument();

    // Public Navbar and Footer must NOT render inside /dashboard
    expect(screen.queryByRole('navigation', { name: /primary navigation/i })).not.toBeInTheDocument();
    expect(document.querySelector('footer')).not.toBeInTheDocument();
    expect(document.querySelector('.dashboard-theme')).toBeInTheDocument();

    // Sidebar navigation is rendered, collapsible, and navigates across feature pages
    expect(screen.getByRole('navigation', { name: /dashboard sidebar navigation/i })).toBeInTheDocument();
    const aside = document.querySelector('aside');
    expect(aside).toHaveAttribute('data-collapsed', 'false');
    fireEvent.click(screen.getByRole('button', { name: /collapse sidebar/i }));
    expect(aside).toHaveAttribute('data-collapsed', 'true');
    fireEvent.click(screen.getByRole('button', { name: /expand sidebar/i }));
    expect(aside).toHaveAttribute('data-collapsed', 'false');

    fireEvent.click(screen.getByRole('link', { name: /context calendar/i }));
    expect(
      screen.getByRole('heading', { level: 1, name: /household context calendar\./i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /meters & appliances/i }));
    expect(
      screen.getByRole('heading', { level: 1, name: /meters & appliances\./i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /safe verification/i }));
    expect(
      screen.getByRole('heading', { level: 1, name: /safe consumer verification\./i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /peer research/i }));
    expect(
      screen.getByRole('heading', { level: 1, name: /cross-household research preview\./i })
    ).toBeInTheDocument();
  });

  it('includes meter number field on /register and creates account', () => {
    window.history.pushState({}, '', '/register');
    render(<App />);

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Nusrat Jahan' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'nusrat@example.com' } });
    fireEvent.change(screen.getByLabelText(/meter number/i), { target: { value: 'MTR-998811' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'securepass123' } });

    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      screen.getByRole('heading', { level: 1, name: /welcome, nusrat\. energy overview\./i })
    ).toBeInTheDocument();
  });

  it('toggles FAQ accordion and opens footer product info dialog', () => {
    window.history.pushState({}, '', '/');
    render(<App />);

    const questionBtn = screen.getByRole('button', {
      name: /does damini confirm electricity theft\?/i,
    });
    expect(questionBtn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(questionBtn);
    expect(questionBtn).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: /data & privacy/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /close modal/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
