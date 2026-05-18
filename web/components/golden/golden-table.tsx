'use client';

import { useState, useMemo } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Download, ChevronDown, ChevronUp, Search } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import type { RiskGolden, Phase, DocumentType } from '@/types';

interface GoldenTableProps {
  risks: RiskGolden[];
}

export function GoldenTable({ risks }: GoldenTableProps) {
  const [search, setSearch] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<Phase | 'all'>('all');
  const [doctypeFilter, setDoctypeFilter] = useState<DocumentType | 'all'>('all');
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const filteredRisks = useMemo(() => {
    return risks.filter((risk) => {
      const matchesSearch =
        search === '' ||
        risk.cause.toLowerCase().includes(search.toLowerCase()) ||
        risk.effect.toLowerCase().includes(search.toLowerCase()) ||
        risk.signal.toLowerCase().includes(search.toLowerCase()) ||
        risk.project_id.toLowerCase().includes(search.toLowerCase());

      const matchesPhase = phaseFilter === 'all' || risk.phase === phaseFilter;
      const matchesDoctype =
        doctypeFilter === 'all' || risk.document_type === doctypeFilter;

      return matchesSearch && matchesPhase && matchesDoctype;
    });
  }, [risks, search, phaseFilter, doctypeFilter]);

  const exportToCsv = () => {
    const headers = [
      'ID',
      'Project ID',
      'Phase',
      'Document Type',
      'Cause',
      'Effect',
      'Signal',
      'QC Score',
      'Occurrences',
      'First Seen',
      'Last Seen',
    ];

    const rows = filteredRisks.map((risk) => [
      risk.id,
      risk.project_id,
      risk.phase,
      risk.document_type,
      `"${risk.cause.replace(/"/g, '""')}"`,
      `"${risk.effect.replace(/"/g, '""')}"`,
      `"${risk.signal.replace(/"/g, '""')}"`,
      risk.qc_score,
      risk.occurrence_count,
      risk.first_seen,
      risk.last_seen,
    ]);

    const csv = [headers, ...rows].map((row) => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `golden-risks-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex-1 max-w-md">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search risks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>
        <div className="flex gap-2">
          <Select value={phaseFilter} onValueChange={(v) => setPhaseFilter(v as Phase | 'all')}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filter by phase" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Phases</SelectItem>
              <SelectItem value="Mobilization">Mobilization</SelectItem>
              <SelectItem value="Pre-Construction">Pre-Construction</SelectItem>
              <SelectItem value="Construction">Construction</SelectItem>
              <SelectItem value="Design">Design</SelectItem>
              <SelectItem value="Closeout">Closeout</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={doctypeFilter}
            onValueChange={(v) => setDoctypeFilter(v as DocumentType | 'all')}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filter by type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="Meeting Minutes">Meeting Minutes</SelectItem>
              <SelectItem value="Change Orders">Change Orders</SelectItem>
              <SelectItem value="Schedule Narratives">Schedule Narratives</SelectItem>
              <SelectItem value="RFI Log">RFI Log</SelectItem>
              <SelectItem value="Site Reports">Site Reports</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={exportToCsv} variant="outline">
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12"></TableHead>
              <TableHead>ID</TableHead>
              <TableHead>Phase</TableHead>
              <TableHead>Document Type</TableHead>
              <TableHead>Cause</TableHead>
              <TableHead>QC Score</TableHead>
              <TableHead>Occurrences</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRisks.map((risk) => (
              <>
                <TableRow
                  key={risk.id}
                  className="cursor-pointer"
                  onClick={() =>
                    setExpandedRow(expandedRow === risk.id ? null : risk.id)
                  }
                >
                  <TableCell>
                    {expandedRow === risk.id ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{risk.id}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{risk.phase}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{risk.document_type}</Badge>
                  </TableCell>
                  <TableCell className="max-w-md truncate">{risk.cause}</TableCell>
                  <TableCell>
                    <Badge
                      variant="secondary"
                      className={
                        risk.qc_score >= 0.9
                          ? 'bg-green-500 text-white'
                          : risk.qc_score >= 0.8
                          ? 'bg-yellow-500 text-white'
                          : 'bg-red-500 text-white'
                      }
                    >
                      {(risk.qc_score * 100).toFixed(0)}%
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      Seen on {risk.occurrence_count} projects
                    </Badge>
                  </TableCell>
                </TableRow>
                {expandedRow === risk.id && (
                  <TableRow>
                    <TableCell colSpan={7} className="bg-muted/50">
                      <div className="p-4 space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-muted-foreground">
                            Effect
                          </p>
                          <p className="text-sm mt-1">{risk.effect}</p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-muted-foreground">
                            Signal
                          </p>
                          <p className="text-sm mt-1">{risk.signal}</p>
                        </div>
                        <div className="flex gap-6 text-xs text-muted-foreground">
                          <span>
                            First seen:{' '}
                            {formatDistanceToNow(new Date(risk.first_seen), {
                              addSuffix: true,
                            })}
                          </span>
                          <span>
                            Last seen:{' '}
                            {formatDistanceToNow(new Date(risk.last_seen), {
                              addSuffix: true,
                            })}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="text-sm text-muted-foreground">
        Showing {filteredRisks.length} of {risks.length} risks
      </div>
    </div>
  );
}
