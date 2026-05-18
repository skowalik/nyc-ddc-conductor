'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Nav } from '@/components/layout/nav';
import { Sidebar } from '@/components/layout/sidebar';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { GoldenTable } from '@/components/golden/golden-table';
import { Skeleton } from '@/components/ui/skeleton';

export default function GoldenPage() {
  const { data: risks, isLoading } = useQuery({
    queryKey: ['risksGolden'],
    queryFn: () => api.getRisksGolden(),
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
              <h1 className="text-3xl font-bold tracking-tight">
                Golden Risk Library
              </h1>
              <p className="text-muted-foreground mt-2">
                Curated, QC-approved risks from historical projects
              </p>
            </div>

            {isLoading ? (
              <Skeleton className="h-96" />
            ) : risks ? (
              <GoldenTable risks={risks} />
            ) : null}
          </div>
        </main>
      </div>
    </>
  );
}
