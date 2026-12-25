import { RefreshCw } from 'lucide-react';
import { usePersistence } from '../app/providers/persistence-context';
import { copy } from '../i18n';
import { storageErrorMessage } from '../i18n/errors';
import { Alert } from './ui/alert';
import { Button } from './ui/button';

/** Bounded local-storage status alert: hidden when ready, shows loading/error + retry. */
export function StorageStatusAlert({ className }: { className?: string }) {
  const { status, error, retryInitialization } = usePersistence();

  if (status === 'ready') return null;
  if (status === 'initializing') {
    return (
      <Alert variant="info" className={className} data-testid="storage-status">
        {copy.storage.initializing}
      </Alert>
    );
  }
  return (
    <Alert
      variant="error"
      role="alert"
      className={className}
      title={copy.storage.degraded}
      data-testid="storage-status"
    >
      <p>{error ? storageErrorMessage(error) : copy.storage.degraded}</p>
      <div className="mt-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void retryInitialization()}
          data-testid="storage-retry"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          {copy.storage.retry}
        </Button>
      </div>
    </Alert>
  );
}
