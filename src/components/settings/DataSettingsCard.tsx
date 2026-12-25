import { useState } from 'react';
import { Download, ShieldCheck, Trash2 } from 'lucide-react';
import { usePersistence } from '../../app/providers/persistence-context';
import { useSessionSnapshot } from '../../app/providers/session-context';
import { useAppSettings, useSettingsStore } from '../../app/providers/settings-context';
import { toAppError, type AppError } from '../../domain/errors';
import { copy } from '../../i18n';
import { storageErrorMessage } from '../../i18n/errors';
import { formatTemplate } from '../../lib/format';
import { Alert } from '../ui/alert';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';

const page = copy.pages.settings;
const RETENTION_PRESETS = [7, 30, 90, 180, 365] as const;

function isSessionActive(state: string): boolean {
  return state === 'starting' || state === 'active' || state === 'paused' || state === 'stopping';
}

/** Real local data controls: retention setting, JSON export download, confirmed delete-all. */
export function DataSettingsCard() {
  const settings = useAppSettings();
  const store = useSettingsStore();
  const { status, exportData, deleteAllData } = usePersistence();
  const sessionState = useSessionSnapshot().state;
  const sessionActive = isSessionActive(sessionState);

  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<{ filename: string } | null>(null);
  const [exportError, setExportError] = useState<AppError | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<AppError | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState(false);

  const retention = settings.privacy.retentionDays;
  const retentionValue = retention === null ? 'keep' : String(retention);
  const retentionOptions: number[] = [...RETENTION_PRESETS];
  if (retention !== null && !retentionOptions.includes(retention)) {
    retentionOptions.push(retention);
    retentionOptions.sort((a, b) => a - b);
  }

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);
    setExportMessage(null);
    try {
      const result = await exportData();
      setExportMessage({ filename: result.filename });
    } catch (caught) {
      setExportError(toAppError(caught, 'EXPORT_FAILED'));
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAll = async () => {
    setDeleting(true);
    setDeleteError(null);
    setDeleteSuccess(false);
    try {
      await deleteAllData();
      setConfirmingDelete(false);
      setDeleteSuccess(true);
      setExportMessage(null);
      setExportError(null);
    } catch (caught) {
      setDeleteError(toAppError(caught, 'STORAGE_DELETE_FAILED'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card data-testid="settings-data-card" aria-labelledby="settings-data-title">
      <CardHeader>
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-slate-100 p-2 text-slate-700">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <CardTitle id="settings-data-title">{page.dataTitle}</CardTitle>
        </div>
        <CardDescription>{page.dataNote}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-1.5">
          <label htmlFor="settings-retention" className="block text-sm font-medium text-slate-800">
            {page.retentionLabel}
          </label>
          <select
            id="settings-retention"
            value={retentionValue}
            disabled={status !== 'ready'}
            onChange={(event) => {
              const value = event.target.value;
              store.updateSettings({
                privacy: { retentionDays: value === 'keep' ? null : Number(value) },
              });
            }}
            className="h-10 w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm"
          >
            <option value="keep">{page.retentionKeep}</option>
            {retentionOptions.map((days) => (
              <option key={days} value={String(days)}>
                {formatTemplate(page.retentionDaysOption, { days })}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500">{page.retentionHint}</p>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={exporting || status !== 'ready'}
              onClick={() => void handleExport()}
              data-testid="settings-export"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {exporting ? page.exportingLabel : page.exportLabel}
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={deleting || sessionActive || status !== 'ready'}
              onClick={() => {
                setConfirmingDelete(true);
                setDeleteSuccess(false);
                setDeleteError(null);
              }}
              data-testid="settings-delete-all"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {deleting ? page.deletingLabel : page.deleteAllLabel}
            </Button>
          </div>
          <p className="text-xs text-slate-500">{page.exportHint}</p>
          {sessionActive ? (
            <p className="text-xs text-amber-800" data-testid="settings-delete-all-blocked">
              {page.deleteAllBlockedActive}
            </p>
          ) : null}
        </div>

        {exportError ? (
          <Alert variant="error" role="alert" data-testid="settings-export-error">
            {storageErrorMessage(exportError)}
          </Alert>
        ) : null}
        {exportMessage ? (
          <Alert
            variant="success"
            role="status"
            title={page.exportSuccessTitle}
            data-testid="settings-export-success"
          >
            {formatTemplate(page.exportSuccessBody, { filename: exportMessage.filename })}
          </Alert>
        ) : null}

        {confirmingDelete ? (
          <Alert
            variant="warning"
            role="alertdialog"
            title={page.deleteAllConfirmTitle}
            data-testid="settings-delete-all-confirm"
          >
            <p>{page.deleteAllConfirmBody}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="danger"
                size="sm"
                disabled={deleting}
                onClick={() => void handleDeleteAll()}
                data-testid="settings-delete-all-confirm-action"
              >
                {deleting ? page.deletingLabel : page.deleteAllConfirmAction}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={deleting}
                onClick={() => setConfirmingDelete(false)}
                data-testid="settings-delete-all-cancel"
              >
                {page.deleteAllCancel}
              </Button>
            </div>
          </Alert>
        ) : null}

        {deleteError ? (
          <Alert variant="error" role="alert" data-testid="settings-delete-all-error">
            {storageErrorMessage(deleteError)}
          </Alert>
        ) : null}
        {deleteSuccess ? (
          <Alert variant="success" role="status" data-testid="settings-delete-all-success">
            {page.deleteAllSuccess}
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}
