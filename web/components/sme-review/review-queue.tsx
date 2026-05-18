'use client';

import { RiskCard } from './risk-card';
import type { RiskV1 } from '@/types';

interface ReviewQueueProps {
  risks: RiskV1[];
  onAction: (
    id: string,
    action: 'approve' | 'reject' | 'edit',
    updates?: Partial<RiskV1>
  ) => void;
}

export function ReviewQueue({ risks, onAction }: ReviewQueueProps) {
  if (risks.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">No risks pending review</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {risks.map((risk) => (
        <RiskCard key={risk.id} risk={risk} onAction={onAction} />
      ))}
    </div>
  );
}
