'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Skeleton } from '@/components/ui/skeleton';
import { Nav } from '@/components/layout/nav';
import { Sidebar } from '@/components/layout/sidebar';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { KpiCards } from '@/components/dashboard/kpi-cards';
import { PhaseChart } from '@/components/dashboard/phase-chart';
import { DoctypeChart } from '@/components/dashboard/doctype-chart';
import { WorkflowTable } from '@/components/dashboard/workflow-table';
import { ForecastSeverityChart } from '@/components/dashboard/forecast-severity-chart';

export default function Home() {
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['stats'],
    queryFn: () => api.getStats(),
  });

  const { data: workflowsData, isLoading: workflowsLoading } = useQuery({
    queryKey: ['workflows'],
    queryFn: () => api.getWorkflows(),
  });

  return (
    <>
      <Nav />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6">
          <Breadcrumbs />
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
              <p className="text-muted-foreground mt-2">
                NYC DDC Risk Management System
              </p>
            </div>

            {statsLoading ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-32" />
                ))}
              </div>
            ) : stats ? (
              <KpiCards stats={stats} />
            ) : null}

            <div className="grid gap-6 md:grid-cols-2">
              {statsLoading ? (
                <>
                  <Skeleton className="h-[400px]" />
                  <Skeleton className="h-[400px]" />
                </>
              ) : stats ? (
                <>
                  <PhaseChart stats={stats} />
                  <DoctypeChart stats={stats} />
                </>
              ) : null}
            </div>

            {stats?.forecast_by_severity?.length ? <ForecastSeverityChart stats={stats} /> : null}

            {workflowsLoading ? (
              <Skeleton className="h-96" />
            ) : workflowsData?.workflows ? (
              <WorkflowTable workflows={workflowsData.workflows} />
            ) : null}
          </div>
        </main>
      </div>
    </>
  );
}
