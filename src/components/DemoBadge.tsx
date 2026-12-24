import { Badge } from './ui/badge';
import { copy } from '../i18n';

export function DemoBadge({ className }: { className?: string }) {
  return (
    <Badge variant="demo" className={className} data-demo="true">
      {copy.demo.badge}
    </Badge>
  );
}
