'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';
import type { Workflow, WorkflowStatus } from '@/types';

interface WorkflowTableProps {
  workflows: Workflow[];
}

const statusColors: Record<WorkflowStatus, string> = {
  running: 'bg-blue-500',
  awaiting_sme: 'bg-yellow-500',
  qc_running: 'bg-purple-500',
  published: 'bg-green-500',
  failed: 'bg-red-500',
};

const statusLabels: Record<WorkflowStatus, string> = {
  running: 'Running',
  awaiting_sme: 'Awaiting SME',
  qc_running: 'QC Running',
  published: 'Published',
  failed: 'Failed',
};

export function WorkflowTable({ workflows }: WorkflowTableProps) {
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow | null>(null);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Recent Workflows</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Workflow ID</TableHead>
                <TableHead>Project ID</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Started</TableHead>
                <TableHead>Accuracy</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {workflows.map((workflow) => (
                <TableRow
                  key={workflow.workflow_id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => setSelectedWorkflow(workflow)}
                >
                  <TableCell className="font-mono text-sm">
                    {workflow.workflow_id}
                  </TableCell>
                  <TableCell className="font-mono font-medium">
                    {workflow.project_id}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="secondary"
                      className={cn(
                        'text-white',
                        statusColors[workflow.status]
                      )}
                    >
                      {statusLabels[workflow.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {formatDistanceToNow(new Date(workflow.started_at), {
                      addSuffix: true,
                    })}
                  </TableCell>
                  <TableCell>
                    {workflow.accuracy
                      ? `${(workflow.accuracy * 100).toFixed(1)}%`
                      : '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Sheet
        open={!!selectedWorkflow}
        onOpenChange={() => setSelectedWorkflow(null)}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Workflow Details</SheetTitle>
            <SheetDescription>
              {selectedWorkflow?.workflow_id}
            </SheetDescription>
          </SheetHeader>
          {selectedWorkflow && (
            <div className="mt-6 space-y-4">
              <div>
                <p className="text-sm font-medium">Project ID</p>
                <p className="text-sm text-muted-foreground font-mono">
                  {selectedWorkflow.project_id}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium">Status</p>
                <Badge
                  variant="secondary"
                  className={cn(
                    'text-white mt-1',
                    statusColors[selectedWorkflow.status]
                  )}
                >
                  {statusLabels[selectedWorkflow.status]}
                </Badge>
              </div>
              <div>
                <p className="text-sm font-medium">Started</p>
                <p className="text-sm text-muted-foreground">
                  {new Date(selectedWorkflow.started_at).toLocaleString()}
                </p>
              </div>
              {selectedWorkflow.completed_at && (
                <div>
                  <p className="text-sm font-medium">Completed</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(selectedWorkflow.completed_at).toLocaleString()}
                  </p>
                </div>
              )}
              {selectedWorkflow.accuracy && (
                <div>
                  <p className="text-sm font-medium">Accuracy</p>
                  <p className="text-sm text-muted-foreground">
                    {(selectedWorkflow.accuracy * 100).toFixed(1)}%
                  </p>
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
