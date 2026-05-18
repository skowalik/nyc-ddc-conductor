'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import type { WorkflowStatus } from '@/types';
import { Home, ClipboardCheck, Database, Search, Building2, TrendingUp } from 'lucide-react';

const navItems = [
  { href: '/', label: 'Dashboard', icon: Home, exact: true },
  { href: '/sme-review', label: 'SME Review', icon: ClipboardCheck, exact: true },
  { href: '/golden', label: 'Golden Library', icon: Database, exact: true },
  { href: '/identify', label: 'Identify Risks', icon: Search, exact: true },
  { href: '/projects', label: 'Projects', icon: Building2, exact: false },
  { href: '/forecast', label: 'Forecast', icon: TrendingUp, exact: true },
];

const statusColors: Record<WorkflowStatus, string> = {
  running: 'bg-blue-500',
  awaiting_sme: 'bg-yellow-500',
  qc_running: 'bg-purple-500',
  published: 'bg-green-500',
  failed: 'bg-red-500',
};

const statusLabels: Record<WorkflowStatus, string> = {
  running: 'Running',
  awaiting_sme: 'SME Review',
  qc_running: 'QC',
  published: 'Published',
  failed: 'Failed',
};

export function Sidebar() {
  const pathname = usePathname();
  const { data, isLoading } = useQuery({
    queryKey: ['workflows'],
    queryFn: () => api.getWorkflows(),
    refetchInterval: 30000,
  });

  return (
    <aside className="hidden lg:block w-64 border-r bg-card h-[calc(100vh-4rem)] sticky top-16">
      <ScrollArea className="h-full">
        <div className="p-4 space-y-6">
          <div>
            <h3 className="text-sm font-semibold mb-3 text-muted-foreground">
              Navigation
            </h3>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                      pathname === item.href || (!item.exact && pathname.startsWith(item.href))
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div>
            <h3 className="text-sm font-semibold mb-3 text-muted-foreground">
              Recent Workflows
            </h3>
            {isLoading ? (
              <div className="space-y-2">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {data?.workflows.slice(0, 6).map((workflow) => (
                  <div
                    key={workflow.workflow_id}
                    className="p-2 rounded-md border bg-card hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-mono font-medium truncate">
                          {workflow.project_id}
                        </p>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          {workflow.workflow_id}
                        </p>
                      </div>
                      <Badge
                        variant="secondary"
                        className={cn(
                          'text-white text-xs shrink-0',
                          statusColors[workflow.status]
                        )}
                      >
                        {statusLabels[workflow.status]}
                      </Badge>
                    </div>
                    {workflow.accuracy && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Accuracy: {(workflow.accuracy * 100).toFixed(0)}%
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </ScrollArea>
    </aside>
  );
}
