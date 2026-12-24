import { Bell, Camera, Download, Settings, ShieldCheck, Trash2 } from 'lucide-react';
import { DemoBadge } from '../components/DemoBadge';
import { DemoBanner } from '../components/DemoBanner';
import { PageHeader } from '../components/PageHeader';
import { Alert } from '../components/ui/alert';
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

const page = copy.pages.settings;

const disabledControlClass =
  'rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 disabled:cursor-not-allowed disabled:opacity-70';

export default function SettingsPage() {
  return (
    <>
      <PageHeader title={page.title} description={page.description} />

      <div className="space-y-5">
        <DemoBanner />
        <Alert variant="info">{page.previewNote}</Alert>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-blue-50 p-2 text-blue-700">
                    <Camera className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <CardTitle>{page.cameraTitle}</CardTitle>
                </div>
                <DemoBadge />
              </div>
              <CardDescription>{page.cameraNote}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="settings-camera"
                  className="block text-sm font-medium text-slate-800"
                >
                  {page.cameraSelectLabel}
                </label>
                <select
                  id="settings-camera"
                  disabled
                  defaultValue="default"
                  className={`${disabledControlClass} w-full`}
                >
                  <option value="default">{page.cameraDefaultOption}</option>
                </select>
              </div>
              <ul className="space-y-2 text-sm text-slate-700">
                {copy.pages.session.privacyPoints.map((point) => (
                  <li key={point} className="flex items-start gap-2">
                    <ShieldCheck
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-amber-50 p-2 text-amber-800">
                    <Bell className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <CardTitle>{page.alertsTitle}</CardTitle>
                </div>
                <DemoBadge />
              </div>
              <CardDescription>{page.alertsNote}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <label className="flex items-start gap-2.5 text-sm text-slate-800">
                <input type="checkbox" disabled defaultChecked className="mt-0.5 h-4 w-4" />
                <span>{page.alertPhoneLabel}</span>
              </label>
              <label className="flex items-start gap-2.5 text-sm text-slate-800">
                <input type="checkbox" disabled defaultChecked className="mt-0.5 h-4 w-4" />
                <span>{page.alertEyesLabel}</span>
              </label>
              <label className="flex items-start gap-2.5 text-sm text-slate-800">
                <input type="checkbox" disabled className="mt-0.5 h-4 w-4" />
                <span>{page.alertSoundLabel}</span>
              </label>
              <div className="space-y-1.5">
                <label
                  htmlFor="settings-cooldown"
                  className="block text-sm font-medium text-slate-800"
                >
                  {page.alertCooldownLabel}
                </label>
                <input
                  id="settings-cooldown"
                  type="number"
                  min={15}
                  max={600}
                  defaultValue={60}
                  disabled
                  className={`${disabledControlClass} w-32`}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-slate-100 p-2 text-slate-700">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <CardTitle>{page.dataTitle}</CardTitle>
                </div>
                <DemoBadge />
              </div>
              <CardDescription>{page.dataNote}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="settings-retention"
                  className="block text-sm font-medium text-slate-800"
                >
                  {page.retentionLabel}
                </label>
                <select
                  id="settings-retention"
                  disabled
                  defaultValue="keep"
                  className={`${disabledControlClass} w-full max-w-sm`}
                >
                  <option value="keep">{page.retentionKeep}</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" disabled>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {page.exportLabel}
                </Button>
                <Button variant="danger" size="sm" disabled>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {page.deleteAllLabel}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-slate-100 p-2 text-slate-700">
                    <Settings className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <CardTitle>{page.appearanceTitle}</CardTitle>
                </div>
                <DemoBadge />
              </div>
              <CardDescription>{page.appearanceNote}</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
                {page.futureSettings.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </CardContent>
            <CardFooter>
              <p className="text-xs text-slate-500">{copy.demo.previewNote}</p>
            </CardFooter>
          </Card>
        </div>
      </div>
    </>
  );
}
