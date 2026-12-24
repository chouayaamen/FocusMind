import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { buttonClasses } from '../components/ui/button-variants';
import { copy } from '../i18n';
import { Card, CardContent } from '../components/ui/card';

export default function NotFoundPage() {
  return (
    <>
      <PageHeader title={copy.pages.notFound.title} description={copy.pages.notFound.description} />
      <Card>
        <CardContent className="pt-6">
          <EmptyState
            icon={Search}
            title={copy.errors.routeTitle}
            description={copy.errors.routeBody}
            action={
              <Link to="/" className={buttonClasses('primary', 'sm', 'mt-2')}>
                {copy.errors.backHome}
              </Link>
            }
          />
        </CardContent>
      </Card>
    </>
  );
}
