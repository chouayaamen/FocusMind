import { Camera, Settings } from 'lucide-react';
import { DemoBadge } from '../components/DemoBadge';
import { PageHeader } from '../components/PageHeader';
import { DataSettingsCard } from '../components/settings/DataSettingsCard';
import { SessionRulesSettings } from '../components/settings/SessionRulesSettings';
import { StorageStatusAlert } from '../components/StorageStatusAlert';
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
        <StorageStatusAlert />

        <SessionRulesSettings />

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
                <p className="text-xs text-slate-500">{page.cameraPreviewNote}</p>
              </div>
              <ul className="space-y-2 text-sm text-slate-700">
                {copy.camera.privacyPoints.map((point) => (
                  <li key={point} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-700" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <DataSettingsCard />

          <Card className="lg:col-span-2">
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
              <p className="text-xs text-slate-500">{page.appearancePreviewNote}</p>
            </CardFooter>
          </Card>
        </div>
      </div>
    </>
  );
}
