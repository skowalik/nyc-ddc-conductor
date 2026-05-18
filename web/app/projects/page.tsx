'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Nav } from '@/components/layout/nav';
import { Sidebar } from '@/components/layout/sidebar';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Sparkles, ArrowRight, Building2, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import Link from 'next/link';
import type { Project, ProjectStatus } from '@/types';

const statusConfig: Record<ProjectStatus, { label: string; className: string }> = {
  planning: { label: 'Planning', className: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  matched: { label: 'Matched', className: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300' },
  in_progress: { label: 'In Progress', className: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300' },
};

function formatCost(cost: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(cost);
}

function ProjectCard({ project }: { project: Project }) {
  const queryClient = useQueryClient();
  const [isMatching, setIsMatching] = useState(false);
  const status = statusConfig[project.status];

  const handleMatch = async () => {
    setIsMatching(true);
    try {
      const result = await api.matchProject(project.project_id);
      toast.success(`Matched ${result.matched} risks for ${project.name}`);
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      await queryClient.invalidateQueries({ queryKey: ['stats'] });
    } catch {
      toast.error('Failed to run matching agent');
    } finally {
      setIsMatching(false);
    }
  };

  return (
    <Card className="flex flex-col hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base leading-snug">{project.name}</CardTitle>
          <Badge className={status.className}>{status.label}</Badge>
        </div>
        <div className="flex flex-wrap gap-1 mt-2">
          <Badge variant="outline" className="text-xs">{project.borough}</Badge>
          <Badge variant="outline" className="text-xs">{project.program}</Badge>
          <Badge variant="outline" className="text-xs">{project.phase}</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col flex-1 gap-4">
        <p className="text-sm text-muted-foreground line-clamp-2">{project.description}</p>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Budget</span>
          <span className="font-semibold">{formatCost(project.estimated_cost)}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Timeline</span>
          <span className="font-mono text-xs">{project.planned_start} → {project.planned_end}</span>
        </div>
        <div className="mt-auto flex gap-2">
          <Button size="sm" onClick={handleMatch} disabled={isMatching} className="flex-1">
            <Sparkles className="w-3.5 h-3.5 mr-1.5" />
            {isMatching ? 'Matching...' : 'Run Matching Agent'}
          </Button>
          <Link href={`/projects/${project.project_id}`} className="inline-flex">
            <Button size="sm" variant="outline">
              View Forecast <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function ProjectsPage() {
  const { data: projects, isLoading, isError } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.getProjects(),
  });
  const { data: stats } = useQuery({
    queryKey: ['stats'],
    queryFn: () => api.getStats(),
  });

  return (
    <>
      <Nav />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6">
          <Breadcrumbs />
          <div className="space-y-6">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                  <Building2 className="w-7 h-7" />
                  Projects
                </h1>
                <p className="text-muted-foreground mt-2">
                  {stats ? (
                    <>
                      {stats.total_projects ?? projects?.length ?? 0} projects &middot;{' '}
                      {stats.total_forecasted ?? 0} forecasted risks
                    </>
                  ) : 'NYC DDC active project portfolio'}
                </p>
              </div>
            </div>

            {isLoading ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-72" />)}
              </div>
            ) : isError ? (
              <div className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="w-4 h-4" />
                <span>Failed to load projects</span>
              </div>
            ) : projects?.length ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {projects.map((project) => (
                  <ProjectCard key={project.project_id} project={project} />
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">No projects found.</p>
            )}
          </div>
        </main>
      </div>
    </>
  );
}
