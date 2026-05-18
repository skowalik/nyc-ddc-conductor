'use client';
import { use, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Nav } from '@/components/layout/nav';
import { Sidebar } from '@/components/layout/sidebar';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Sparkles, Download, CheckCircle, XCircle, Eye, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import type { ForecastedRisk, Severity, PMStatus } from '@/types';

function formatCost(cost: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(cost);
}

const severityConfig: Record<Severity, { label: string; className: string }> = {
  high: { label: 'High', className: 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300' },
  medium: { label: 'Medium', className: 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300' },
  low: { label: 'Low', className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' },
};

const severityOrder: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

const pmStatusRowClass: Record<PMStatus, string> = {
  pending: '',
  accepted: 'bg-emerald-50/40 dark:bg-emerald-950/20',
  dismissed: 'bg-red-50/40 dark:bg-red-950/20',
  watching: 'bg-blue-50/40 dark:bg-blue-950/20',
};

function sortRisks(risks: ForecastedRisk[]): ForecastedRisk[] {
  return [...risks].sort((a, b) => {
    const sev = severityOrder[a.severity] - severityOrder[b.severity];
    if (sev !== 0) return sev;
    return b.match_score - a.match_score;
  });
}

function MatchScoreBar({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(score * 100)}%` }} />
      </div>
      <span className="text-xs font-mono">{Math.round(score * 100)}%</span>
    </div>
  );
}

function RiskRow({ risk, projectId }: { risk: ForecastedRisk; projectId: string }) {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const sev = severityConfig[risk.severity];

  const handleAction = async (action: 'accept' | 'dismiss' | 'watching') => {
    setLoading(true);
    try {
      await api.forecastAction(risk.id, action);
      const label = action === 'accept' ? 'Accepted' : action === 'dismiss' ? 'Dismissed' : 'Watching';
      toast.success(`${label}: ${risk.cause.slice(0, 40)}...`);
      await queryClient.invalidateQueries({ queryKey: ['forecast', projectId] });
    } catch {
      toast.error('Failed to update risk status');
    } finally {
      setLoading(false);
    }
  };

  return (
    <TableRow className={pmStatusRowClass[risk.pm_status]}>
      <TableCell>
        <Badge className={sev.className}>{sev.label}</Badge>
      </TableCell>
      <TableCell>
        <MatchScoreBar score={risk.match_score} />
      </TableCell>
      <TableCell className="font-mono text-xs">{Math.round(risk.probability * 100)}%</TableCell>
      <TableCell className="max-w-[160px]">
        <p className="text-xs truncate" title={risk.signal}>{risk.signal}</p>
      </TableCell>
      <TableCell className="max-w-[200px]">
        <p className="text-xs text-muted-foreground">{risk.cause}</p>
        <p className="text-xs mt-0.5">→ {risk.effect}</p>
      </TableCell>
      <TableCell className="max-w-[180px]">
        <p className="text-xs text-muted-foreground">{risk.mitigation}</p>
      </TableCell>
      <TableCell>
        {risk.pm_status === 'pending' ? (
          <div className="flex gap-1">
            <Button size="icon" variant="ghost" className="w-7 h-7 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50" disabled={loading} onClick={() => handleAction('accept')} title="Accept">
              <CheckCircle className="w-3.5 h-3.5" />
            </Button>
            <Button size="icon" variant="ghost" className="w-7 h-7 text-blue-600 hover:text-blue-700 hover:bg-blue-50" disabled={loading} onClick={() => handleAction('watching')} title="Watch">
              <Eye className="w-3.5 h-3.5" />
            </Button>
            <Button size="icon" variant="ghost" className="w-7 h-7 text-red-600 hover:text-red-700 hover:bg-red-50" disabled={loading} onClick={() => handleAction('dismiss')} title="Dismiss">
              <XCircle className="w-3.5 h-3.5" />
            </Button>
          </div>
        ) : (
          <Badge variant="outline" className="text-xs capitalize">{risk.pm_status}</Badge>
        )}
      </TableCell>
    </TableRow>
  );
}

export default function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params);
  const queryClient = useQueryClient();
  const [isMatching, setIsMatching] = useState(false);

  const { data: projects } = useQuery({ queryKey: ['projects'], queryFn: () => api.getProjects() });
  const project = projects?.find((p) => p.project_id === projectId);

  const { data: risks, isLoading: risksLoading } = useQuery({
    queryKey: ['forecast', projectId],
    queryFn: () => api.getForecastedRisks(projectId),
  });

  const { data: template } = useQuery({
    queryKey: ['template', projectId],
    queryFn: () => api.getRiskTemplate(projectId),
  });

  const handleMatch = async () => {
    setIsMatching(true);
    try {
      const result = await api.matchProject(projectId);
      toast.success(`Matched ${result.matched} risks`);
      await queryClient.invalidateQueries({ queryKey: ['forecast', projectId] });
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
    } catch {
      toast.error('Failed to run matching agent');
    } finally {
      setIsMatching(false);
    }
  };

  const handleDownload = () => {
    if (!template) return;
    const json = JSON.stringify(template.payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `risk-template-${projectId}-v${template.version}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded risk-template-${projectId}-v${template.version}.json`);
  };

  const sortedRisks = risks ? sortRisks(risks) : [];

  return (
    <>
      <Nav />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6">
          <Breadcrumbs />
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-2">
                    <CardTitle className="text-2xl">{project?.name ?? projectId}</CardTitle>
                    <div className="flex flex-wrap gap-2">
                      {project && (
                        <>
                          <Badge variant="outline">{project.borough}</Badge>
                          <Badge variant="outline">{project.program}</Badge>
                          <Badge variant="outline">{project.phase}</Badge>
                        </>
                      )}
                    </div>
                    {project && (
                      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground pt-1">
                        <span>Budget: <strong className="text-foreground">{formatCost(project.estimated_cost)}</strong></span>
                        <span>Start: <strong className="text-foreground">{project.planned_start}</strong></span>
                        <span>End: <strong className="text-foreground">{project.planned_end}</strong></span>
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button size="sm" onClick={handleMatch} disabled={isMatching}>
                      <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                      {isMatching ? 'Matching...' : 'Run Matching'}
                    </Button>
                    <Button size="sm" variant="outline" onClick={handleDownload} disabled={!template}>
                      <Download className="w-3.5 h-3.5 mr-1.5" />
                      Download Risk Template
                    </Button>
                  </div>
                </div>
              </CardHeader>
            </Card>

            <div>
              <h2 className="text-xl font-semibold mb-3">Forecasted Risks</h2>
              {risksLoading ? (
                <Skeleton className="h-64" />
              ) : sortedRisks.length > 0 ? (
                <Card>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Severity</TableHead>
                        <TableHead>Match Score</TableHead>
                        <TableHead>Probability</TableHead>
                        <TableHead>Signal</TableHead>
                        <TableHead>Cause → Effect</TableHead>
                        <TableHead>Mitigation</TableHead>
                        <TableHead>PM Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedRisks.map((risk) => (
                        <RiskRow key={risk.id} risk={risk} projectId={projectId} />
                      ))}
                    </TableBody>
                  </Table>
                </Card>
              ) : (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <AlertTriangle className="w-4 h-4" />
                  <span>No forecasted risks yet. Run the Matching Agent to generate forecasts.</span>
                </div>
              )}
            </div>

            {template && (
              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <CardTitle>Risk Template v{template.version}</CardTitle>
                    <Button size="sm" variant="outline" onClick={handleDownload}>
                      <Download className="w-3.5 h-3.5 mr-1.5" />
                      Download v{template.version} JSON
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">{template.summary}</p>
                  <div className="flex flex-wrap gap-4 text-sm">
                    <span>Generated: <strong>{format(new Date(template.generated_at), 'MMM d, yyyy HH:mm')}</strong></span>
                    <span>Total Risks: <strong>{template.total_risks}</strong></span>
                    <span>High Severity: <strong className="text-red-600">{template.high_severity}</strong></span>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </main>
      </div>
    </>
  );
}
