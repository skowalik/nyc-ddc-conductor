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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { RefreshCw, TrendingUp, AlertTriangle, CheckCircle, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { useRouter } from 'next/navigation';
import type { ForecastSummaryRow } from '@/types';

function SeverityBar({ row }: { row: ForecastSummaryRow }) {
  const total = row.total_forecasted || 1;
  return (
    <div className="flex h-3 rounded overflow-hidden w-24 gap-px">
      {row.high_severity > 0 && (
        <div className="bg-red-500 rounded-l" style={{ width: `${(row.high_severity / total) * 100}%` }} title={`High: ${row.high_severity}`} />
      )}
      {row.medium_severity > 0 && (
        <div className="bg-amber-400" style={{ width: `${(row.medium_severity / total) * 100}%` }} title={`Medium: ${row.medium_severity}`} />
      )}
      {row.low_severity > 0 && (
        <div className="bg-slate-300 dark:bg-slate-600 rounded-r" style={{ width: `${(row.low_severity / total) * 100}%` }} title={`Low: ${row.low_severity}`} />
      )}
    </div>
  );
}

function formatBudget(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

export default function ForecastPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { data: summary, isLoading, isError } = useQuery({
    queryKey: ['forecastSummary'],
    queryFn: () => api.getForecastSummary(),
  });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await api.refreshForecastView();
      toast.success('Forecast view refreshed');
      await queryClient.invalidateQueries({ queryKey: ['forecastSummary'] });
    } catch {
      toast.error('Failed to refresh forecast view');
    } finally {
      setIsRefreshing(false);
    }
  };

  const kpis = summary ? {
    projectsMatched: summary.filter((r) => r.total_forecasted > 0).length,
    totalHighSeverity: summary.reduce((s, r) => s + r.high_severity, 0),
    totalAccepted: summary.reduce((s, r) => s + r.accepted, 0),
    avgMatchScore: summary.length > 0
      ? Math.round((summary.reduce((s, r) => s + r.avg_match_score, 0) / summary.length) * 100)
      : 0,
  } : null;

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
                  <TrendingUp className="w-7 h-7" />
                  Forecast Dashboard
                </h1>
                <p className="text-muted-foreground mt-2">
                  Powered by materialized view <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">mv_forecast_summary</code>
                </p>
              </div>
              <Button onClick={handleRefresh} disabled={isRefreshing} variant="outline">
                <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
                Refresh View
              </Button>
            </div>

            {kpis ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Projects Matched</CardTitle>
                    <CheckCircle className="w-4 h-4 text-green-500" />
                  </CardHeader>
                  <CardContent><div className="text-2xl font-bold">{kpis.projectsMatched}</div></CardContent>
                </Card>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">High-Severity Forecasts</CardTitle>
                    <AlertTriangle className="w-4 h-4 text-red-500" />
                  </CardHeader>
                  <CardContent><div className="text-2xl font-bold">{kpis.totalHighSeverity}</div></CardContent>
                </Card>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Accepted</CardTitle>
                    <Zap className="w-4 h-4 text-orange-500" />
                  </CardHeader>
                  <CardContent><div className="text-2xl font-bold">{kpis.totalAccepted}</div></CardContent>
                </Card>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Avg Match Score</CardTitle>
                    <TrendingUp className="w-4 h-4 text-blue-500" />
                  </CardHeader>
                  <CardContent><div className="text-2xl font-bold">{kpis.avgMatchScore}%</div></CardContent>
                </Card>
              </div>
            ) : isLoading ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-32" />)}
              </div>
            ) : null}

            {isLoading ? (
              <Skeleton className="h-80" />
            ) : isError ? (
              <div className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="w-4 h-4" />
                <span>Failed to load forecast summary</span>
              </div>
            ) : summary?.length ? (
              <Card>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project</TableHead>
                      <TableHead>Program</TableHead>
                      <TableHead>Phase</TableHead>
                      <TableHead>Budget</TableHead>
                      <TableHead>Severity Mix</TableHead>
                      <TableHead>PM Actions</TableHead>
                      <TableHead>Last Matched</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {summary.map((row) => (
                      <TableRow
                        key={row.project_id}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => router.push(`/projects/${row.project_id}`)}
                      >
                        <TableCell className="font-medium">{row.project_name}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">{row.program}</Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{row.phase}</TableCell>
                        <TableCell className="font-mono text-xs">{formatBudget(row.budget_usd)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <SeverityBar row={row} />
                            <span className="text-xs text-muted-foreground">{row.total_forecasted}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1 flex-wrap">
                            {row.accepted > 0 && <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 text-xs">✓{row.accepted}</Badge>}
                            {row.dismissed > 0 && <Badge className="bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300 text-xs">✗{row.dismissed}</Badge>}
                            {row.watching > 0 && <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 text-xs">👁{row.watching}</Badge>}
                            {row.pending > 0 && <Badge variant="outline" className="text-xs">⏳{row.pending}</Badge>}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(row.last_matched_at), { addSuffix: true })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            ) : (
              <p className="text-muted-foreground">No forecast data available.</p>
            )}
          </div>
        </main>
      </div>
    </>
  );
}
