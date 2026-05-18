'use client';

import { Nav } from '@/components/layout/nav';
import { Sidebar } from '@/components/layout/sidebar';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { IdentifyForm } from '@/components/identify/identify-form';

export default function IdentifyPage() {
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
                Identify Risks
              </h1>
              <p className="text-muted-foreground mt-2">
                Match your project against historical risk patterns
              </p>
            </div>

            <IdentifyForm />
          </div>
        </main>
      </div>
    </>
  );
}
