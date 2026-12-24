import { Camera, Pause, Play, ShieldCheck, Square } from 'lucide-react';
import { DemoBanner } from '../components/DemoBanner';
import { PageHeader } from '../components/PageHeader';
import { Alert } from '../components/ui/alert';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { copy } from '../i18n';

const page = copy.pages.session;

export default function StudySessionPage() {
  return (
    <>
      <PageHeader title={page.title} description={page.description} />

      <div className="space-y-5">
        <DemoBanner />

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{page.formTitle}</CardTitle>
              <CardDescription id="session-preview-note">{page.previewNote}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="demo-subject" className="text-sm font-medium text-slate-800">
                  {page.subjectLabel}
                </label>
                <input
                  id="demo-subject"
                  type="text"
                  disabled
                  aria-describedby="session-preview-note"
                  placeholder={page.subjectPlaceholder}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-70"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="demo-objective" className="text-sm font-medium text-slate-800">
                  {page.objectiveLabel}
                </label>
                <input
                  id="demo-objective"
                  type="text"
                  disabled
                  aria-describedby="session-preview-note"
                  placeholder={page.objectivePlaceholder}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-70"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="demo-duration" className="text-sm font-medium text-slate-800">
                  {page.durationLabel}
                </label>
                <input
                  id="demo-duration"
                  type="number"
                  min={1}
                  max={600}
                  disabled
                  aria-describedby="session-preview-note"
                  placeholder={page.durationPlaceholder}
                  className="w-full max-w-xs rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-70"
                />
              </div>
            </CardContent>
            <CardFooter className="flex-wrap">
              <Button disabled aria-describedby="session-preview-note">
                <Play className="h-4 w-4" aria-hidden="true" />
                {page.startPreview}
              </Button>
              <Button variant="secondary" size="sm" disabled>
                <Pause className="h-4 w-4" aria-hidden="true" />
                {page.pause}
              </Button>
              <Button variant="secondary" size="sm" disabled>
                <Play className="h-4 w-4" aria-hidden="true" />
                {page.resume}
              </Button>
              <Button variant="danger" size="sm" disabled>
                <Square className="h-4 w-4" aria-hidden="true" />
                {page.end}
              </Button>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>{page.cameraTitle}</CardTitle>
                <Badge variant="info">{page.monitoringInactive}</Badge>
              </div>
              <CardDescription>{page.cameraDescription}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-100 text-center">
                <Camera className="h-8 w-8 text-slate-400" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-700">
                  {page.cameraPreviewPlaceholder}
                </p>
                <p className="max-w-xs px-4 text-xs text-slate-500">{page.cameraPreviewHint}</p>
              </div>
              <ul className="space-y-2 text-sm text-slate-700">
                {page.privacyPoints.map((point) => (
                  <li key={point} className="flex items-start gap-2">
                    <ShieldCheck
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <Alert variant="info">{copy.demo.previewNote}</Alert>
            </CardContent>
            <CardFooter>
              <Button
                variant="secondary"
                size="sm"
                disabled
                aria-describedby="session-preview-note"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                {page.stopCamera}
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </>
  );
}
