import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppRoutes } from './router';
import { renderWithRouter } from '../test/test-utils';
import { copy } from '../i18n';

const routeCases = [
  { path: '/', heading: copy.pages.dashboard.title },
  { path: '/session', heading: copy.pages.session.title },
  { path: '/analytics', heading: copy.pages.analytics.title },
  { path: '/history', heading: copy.pages.history.title },
  { path: '/coach', heading: copy.pages.coach.title },
  { path: '/settings', heading: copy.pages.settings.title },
] as const;

describe('App shell and routing', () => {
  it.each(routeCases)(
    'renders $path with its French page title and mandatory demo disclosure',
    async ({ path, heading }) => {
      renderWithRouter(<AppRoutes />, [path]);

      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
      expect(screen.getByTestId('demo-banner')).toHaveTextContent(copy.demo.bannerTitle);
      expect(screen.getByRole('navigation', { name: copy.nav.label })).toBeInTheDocument();
      expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
      expect(screen.getByRole('link', { name: copy.nav.skipToContent })).toHaveAttribute(
        'href',
        '#main-content',
      );
    },
  );

  it('navigates via the main navigation and marks the current page', async () => {
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/']);

    await screen.findByRole('heading', { level: 1, name: copy.pages.dashboard.title });
    const analyticsLink = screen.getByRole('link', { name: copy.nav.analytics });
    expect(analyticsLink).not.toHaveAttribute('aria-current', 'page');

    await user.click(analyticsLink);

    expect(
      await screen.findByRole('heading', { level: 1, name: copy.pages.analytics.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: copy.nav.analytics })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await waitFor(() => {
      expect(document.title).toBe(`${copy.pages.analytics.title} · ${copy.app.name}`);
    });
  });

  it('opens and closes the mobile navigation panel', async () => {
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/']);
    await screen.findByRole('heading', { level: 1, name: copy.pages.dashboard.title });

    const menuButton = screen.getByRole('button', { name: copy.nav.openMenu });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');

    await user.click(menuButton);
    expect(screen.getByRole('button', { name: copy.nav.closeMenu })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(document.getElementById('mobile-navigation')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(document.getElementById('mobile-navigation')).not.toBeInTheDocument();
  });

  it('renders an accessible not-found page for unknown routes', async () => {
    renderWithRouter(<AppRoutes />, ['/route-inconnue']);
    expect(
      await screen.findByRole('heading', { level: 1, name: copy.pages.notFound.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: copy.errors.backHome })).toHaveAttribute('href', '/');
  });

  it('filters demo history sessions and shows an empty state when nothing matches', async () => {
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/history']);
    await screen.findByRole('heading', { level: 1, name: copy.pages.history.title });

    const filter = screen.getByRole('searchbox', { name: copy.pages.history.filterLabel });
    await user.type(filter, 'Histoire');
    expect(screen.getByText('Chronologie Guerre froide')).toBeInTheDocument();
    expect(screen.queryByText('Réviser les intégrales')).not.toBeInTheDocument();

    await user.clear(filter);
    await user.type(filter, 'introuvable-xyz');
    expect(screen.getByText(copy.pages.history.noResultsTitle)).toBeInTheDocument();
  });

  it('shows clearly labeled demo values on the dashboard', async () => {
    renderWithRouter(<AppRoutes />, ['/']);
    await screen.findByRole('heading', { level: 1, name: copy.pages.dashboard.title });
    expect(screen.getAllByText(copy.demo.badge).length).toBeGreaterThan(0);
    expect(screen.getByText('82 / 100')).toBeInTheDocument();
    expect(screen.getByText(copy.common.scoreDisclaimer)).toBeInTheDocument();
  });
});
