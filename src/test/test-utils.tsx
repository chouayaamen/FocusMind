import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders, type AppProvidersProps } from '../app/providers/AppProviders';

export type RenderWithRouterOptions = Omit<AppProvidersProps, 'children'>;

export function renderWithRouter(
  ui: ReactElement,
  initialEntries: string[] = ['/'],
  options: RenderWithRouterOptions = {},
) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AppProviders {...options}>{ui}</AppProviders>
    </MemoryRouter>,
  );
}
