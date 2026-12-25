import { PageHeader } from '../components/PageHeader';
import { SessionWorkspace } from '../components/session/SessionWorkspace';
import { Alert } from '../components/ui/alert';
import { copy } from '../i18n';

const page = copy.pages.session;

export default function StudySessionPage() {
  return (
    <>
      <PageHeader title={page.title} description={page.description} />

      <div className="space-y-5">
        <Alert
          variant="info"
          title={page.scopeTitle}
          data-testid="session-scope-note"
          className="bg-slate-50 text-slate-800"
        >
          <p>{page.scopeBody}</p>
          <p className="mt-1 text-xs opacity-90">{page.scopeNote}</p>
        </Alert>
        <SessionWorkspace />
      </div>
    </>
  );
}
