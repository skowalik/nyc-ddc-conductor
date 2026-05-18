'use client';

import { useState } from 'react';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Check, X, Edit, FileText, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RiskV1, Phase } from '@/types';

interface RiskCardProps {
  risk: RiskV1;
  onAction: (
    id: string,
    action: 'approve' | 'reject' | 'edit',
    updates?: Partial<RiskV1>
  ) => void;
}

const phases: Phase[] = [
  'Mobilization',
  'Pre-Construction',
  'Construction',
  'Design',
  'Closeout',
];

export function RiskCard({ risk, onAction }: RiskCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedCause, setEditedCause] = useState(risk.cause);
  const [editedEffect, setEditedEffect] = useState(risk.effect);
  const [editedSignal, setEditedSignal] = useState(risk.signal);
  const [editedPhase, setEditedPhase] = useState<Phase>(risk.phase);

  const handleSaveEdit = () => {
    onAction(risk.id, 'edit', {
      cause: editedCause,
      effect: editedEffect,
      signal: editedSignal,
      phase: editedPhase,
    });
    setIsEditing(false);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline" className="font-mono text-xs">
                {risk.id}
              </Badge>
              <Badge variant="secondary">{risk.phase}</Badge>
              <Badge variant="outline">{risk.document_type}</Badge>
            </div>
            <p className="text-sm text-muted-foreground font-mono">
              {risk.project_id} • {risk.workflow_id}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Confidence</p>
              <div className="flex items-center gap-2 mt-1">
                <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className={cn(
                      'h-full transition-all',
                      risk.confidence >= 0.9
                        ? 'bg-green-500'
                        : risk.confidence >= 0.8
                        ? 'bg-yellow-500'
                        : 'bg-red-500'
                    )}
                    style={{ width: `${risk.confidence * 100}%` }}
                  />
                </div>
                <span className="text-sm font-medium">
                  {(risk.confidence * 100).toFixed(0)}%
                </span>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsExpanded(!isExpanded)}
            >
              {isExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>
      </CardHeader>

      {isExpanded && (
        <CardContent className="space-y-4">
          {isEditing ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="cause">Cause</Label>
                <Textarea
                  id="cause"
                  value={editedCause}
                  onChange={(e) => setEditedCause(e.target.value)}
                  rows={2}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="effect">Effect</Label>
                <Textarea
                  id="effect"
                  value={editedEffect}
                  onChange={(e) => setEditedEffect(e.target.value)}
                  rows={2}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="signal">Signal</Label>
                <Textarea
                  id="signal"
                  value={editedSignal}
                  onChange={(e) => setEditedSignal(e.target.value)}
                  rows={2}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phase">Phase</Label>
                <Select value={editedPhase} onValueChange={(v) => setEditedPhase(v as Phase)}>
                  <SelectTrigger id="phase">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {phases.map((phase) => (
                      <SelectItem key={phase} value={phase}>
                        {phase}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : (
            <>
              <div>
                <Label className="text-muted-foreground">Cause</Label>
                <p className="mt-1 text-sm">{risk.cause}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Effect</Label>
                <p className="mt-1 text-sm">{risk.effect}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Signal</Label>
                <p className="mt-1 text-sm">{risk.signal}</p>
              </div>
            </>
          )}

          <div className="pt-2 border-t">
            <Sheet>
              <SheetTrigger>
                <Button variant="outline" size="sm" className="w-full">
                  <FileText className="w-4 h-4 mr-2" />
                  View Source Text
                </Button>
              </SheetTrigger>
              <SheetContent className="sm:max-w-2xl">
                <SheetHeader>
                  <SheetTitle>Source Document</SheetTitle>
                  <SheetDescription className="font-mono text-xs">
                    {risk.source_file}
                  </SheetDescription>
                </SheetHeader>
                <div className="mt-6">
                  <div className="p-4 bg-muted rounded-md">
                    <p className="text-sm whitespace-pre-wrap">
                      {risk.source_text ||
                        'Source text not available for this risk.'}
                    </p>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </CardContent>
      )}

      <CardFooter className="flex gap-2">
        {isEditing ? (
          <>
            <Button
              variant="outline"
              onClick={() => {
                setIsEditing(false);
                setEditedCause(risk.cause);
                setEditedEffect(risk.effect);
                setEditedSignal(risk.signal);
                setEditedPhase(risk.phase);
              }}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} className="flex-1">
              Save Changes
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="outline"
              onClick={() => onAction(risk.id, 'reject')}
              className="flex-1"
            >
              <X className="w-4 h-4 mr-2" />
              Reject
            </Button>
            <Button
              variant="outline"
              onClick={() => setIsEditing(true)}
              className="flex-1"
            >
              <Edit className="w-4 h-4 mr-2" />
              Edit
            </Button>
            <Button
              onClick={() => onAction(risk.id, 'approve')}
              className="flex-1"
            >
              <Check className="w-4 h-4 mr-2" />
              Approve
            </Button>
          </>
        )}
      </CardFooter>
    </Card>
  );
}
