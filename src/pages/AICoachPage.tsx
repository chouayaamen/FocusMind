import { Lightbulb, MessageSquare, ShieldCheck } from 'lucide-react';
import { DemoBanner } from '../components/DemoBanner';
import { DemoBadge } from '../components/DemoBadge';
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
import { DEMO_COACH_RECOMMENDATIONS } from '../lib/demo-data';

const page = copy.pages.coach;

export default function AICoachPage() {
  return (
    <>
      <PageHeader title={page.title} description={page.description} />

      <div className="space-y-5">
        <DemoBanner />

        <Alert variant="info" title={page.localOnlyTitle}>
          {page.localOnlyBody}
        </Alert>

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {DEMO_COACH_RECOMMENDATIONS.map((recommendation) => (
            <Card key={recommendation.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-blue-50 p-2 text-blue-700">
                      <Lightbulb className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <CardTitle>{recommendation.title}</CardTitle>
                  </div>
                  <DemoBadge />
                </div>
                <CardDescription className="pt-1">{recommendation.body}</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <div className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 ring-1 ring-slate-200">
                  <p className="font-semibold text-slate-700">{page.evidenceLabel}</p>
                  <p className="mt-1">{recommendation.evidence}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Alert variant="warning" title="Prudence des formulations">
          {page.disclaimer}
        </Alert>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-slate-100 p-2 text-slate-600">
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                </span>
                <CardTitle>{page.assistantTitle}</CardTitle>
              </div>
              <DemoBadge />
            </div>
            <CardDescription>{page.assistantDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-950 ring-1 ring-blue-100">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
              <p>{copy.pages.coach.localOnlyBody}</p>
            </div>
          </CardContent>
          <CardFooter>
            <Button variant="secondary" disabled>
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              {page.assistantDisabledButton}
            </Button>
          </CardFooter>
        </Card>
      </div>
    </>
  );
}
