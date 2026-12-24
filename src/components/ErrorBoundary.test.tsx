import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ErrorBoundary } from './ErrorBoundary';
import { PageLoading } from './PageLoading';
import { copy } from '../i18n';

function Bomb(): never {
  throw new Error('Test explosion');
}

describe('ErrorBoundary and loading states', () => {
  it('renders children when there is no error', () => {
    render(
      <ErrorBoundary>
        <p>Contenu sûr</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('Contenu sûr')).toBeInTheDocument();
  });

  it('catches render errors and displays a recoverable French alert', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(copy.errors.boundaryTitle);
    expect(screen.getByRole('button', { name: copy.errors.reload })).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalled();
  });

  it('exposes an accessible loading status', () => {
    render(<PageLoading />);
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(status).toHaveTextContent(copy.loading.label);
  });
});
