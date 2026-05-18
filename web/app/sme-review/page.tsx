'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Nav } from '@/components/layout/nav';
import { Sidebar } from '@/components/layout/sidebar';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { ReviewQueue } from '@/components/sme-review/review-queue';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import type { RiskV1, ActionRequest } from '@/types';

export default function SmeReviewPage() {
  const queryClient = useQueryClient();

  const { data: allRisks, isLoading } = useQuery({
    queryKey: ['risksV1'],
    queryFn: () => api.getRisksV1(),
  });

  const actionMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: ActionRequest }) =>
      api.performAction(id, action),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['risksV1'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
      
      if (variables.action.action === 'approve') {
        toast.success('Risk approved');
      } else if (variables.action.action === 'reject') {
        toast.success('Risk rejected');
      } else {
        toast.success('Risk updated');
      }
    },
    onError: () => {
      toast.error('Failed to perform action');
    },
  });

  const handleAction = (
    id: string,
    action: 'approve' | 'reject' | 'edit',
    updates?: Partial<RiskV1>
  ) => {
    const actionRequest: ActionRequest = { action };
    
    if (action === 'edit' && updates) {
      actionRequest.cause = updates.cause;
      actionRequest.effect = updates.effect;
      actionRequest.signal = updates.signal;
      actionRequest.phase = updates.phase;
    }

    actionMutation.mutate({ id, action: actionRequest });
  };

  const pendingRisks = allRisks?.filter((r) => r.sme_status === 'pending') || [];
  const approvedCount = allRisks?.filter((r) => r.sme_status === 'approved').length || 0;
  const rejectedCount = allRisks?.filter((r) => r.sme_status === 'rejected').length || 0;
  const totalReviewed = approvedCount + rejectedCount;
  const accuracy = totalReviewed > 0 ? (approvedCount / totalReviewed) * 100 : 0;

  return (
    <>
      <Nav />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6">
          <Breadcrumbs />
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">SME Review Queue</h1>
              <p className="text-muted-foreground mt-2">
                Review and approve extracted risks from pipeline
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="text-2xl font-bold">{pendingRisks.length}</div>
                  <p className="text-xs text-muted-foreground">Pending Review</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="text-2xl font-bold text-green-600">
                    {approvedCount}
                  </div>
                  <p className="text-xs text-muted-foreground">Approved</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="text-2xl font-bold text-red-600">
                    {rejectedCount}
                  </div>
                  <p className="text-xs text-muted-foreground">Rejected</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="text-2xl font-bold text-blue-600">
                    {accuracy.toFixed(0)}%
                  </div>
                  <p className="text-xs text-muted-foreground">Accuracy</p>
                </CardContent>
              </Card>
            </div>

            {isLoading ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-48" />
                ))}
              </div>
            ) : (
              <ReviewQueue risks={pendingRisks} onAction={handleAction} />
            )}
          </div>
        </main>
      </div>
    </>
  );
}
