'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { ChevronDown, ChevronUp, AlertTriangle, Loader2 } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import type { Phase } from '@/types';

const phases: Phase[] = [
  'Mobilization',
  'Pre-Construction',
  'Construction',
  'Design',
  'Closeout',
];

export function IdentifyForm() {
  const [description, setDescription] = useState('');
  const [phase, setPhase] = useState<Phase | undefined>();
  const [expandedMatch, setExpandedMatch] = useState<string | null>(null);

  const identifyMutation = useMutation({
    mutationFn: () =>
      api.identifyRisks({ project_description: description, phase }),
    onError: () => {
      toast.error('Failed to identify risks');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      toast.error('Please enter a project description');
      return;
    }
    identifyMutation.mutate();
  };

  const matches = identifyMutation.data?.matches || [];

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>Describe Your Project</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="description">
                Project Description{' '}
                <span className="text-muted-foreground font-normal">
                  (Include details about scope, location, challenges)
                </span>
              </Label>
              <Textarea
                id="description"
                rows={6}
                placeholder="e.g., New 3-story elementary school in Queens with challenging soil conditions, adjacent to active subway infrastructure. Scope includes structural steel, HVAC, and glazed curtain wall. Anticipated issues with schedule coordination and potential asbestos in existing building..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="resize-none"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phase">
                Project Phase{' '}
                <span className="text-muted-foreground font-normal">(Optional)</span>
              </Label>
              <Select value={phase} onValueChange={(v) => setPhase(v as Phase)}>
                <SelectTrigger id="phase">
                  <SelectValue placeholder="Select a phase" />
                </SelectTrigger>
                <SelectContent>
                  {phases.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={identifyMutation.isPending}
            >
              {identifyMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Analyzing...
                </>
              ) : (
                'Identify Risks'
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <AnimatePresence>
        {identifyMutation.isSuccess && matches.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-4"
          >
            <Card className="border-orange-500 bg-orange-50 dark:bg-orange-950">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-orange-600 mt-0.5" />
                  <div>
                    <p className="font-semibold text-orange-900 dark:text-orange-100">
                      We found {matches.length} historical risk{matches.length > 1 ? 's' : ''}{' '}
                      similar to your project
                    </p>
                    <p className="text-sm text-orange-700 dark:text-orange-300 mt-1">
                      Review these before kickoff to proactively mitigate potential issues
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-3">
              {matches.map((match, index) => (
                <motion.div
                  key={match.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card className="border-l-4 border-l-orange-500">
                    <CardHeader>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <Badge
                              variant="secondary"
                              className="bg-orange-500 text-white"
                            >
                              {(match.match_score * 100).toFixed(0)}% Match
                            </Badge>
                            <Badge variant="secondary">{match.phase}</Badge>
                            <Badge variant="outline">{match.document_type}</Badge>
                            <Badge variant="outline">
                              Seen on {match.occurrence_count} projects
                            </Badge>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setExpandedMatch(
                              expandedMatch === match.id ? null : match.id
                            )
                          }
                        >
                          {expandedMatch === match.id ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                      <CardTitle className="text-base">{match.cause}</CardTitle>
                    </CardHeader>

                    {expandedMatch === match.id && (
                      <CardContent className="space-y-3 border-t pt-4">
                        <div>
                          <p className="text-xs font-semibold text-muted-foreground mb-1">
                            Expected Effect
                          </p>
                          <p className="text-sm">{match.effect}</p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-muted-foreground mb-1">
                            Warning Signal
                          </p>
                          <p className="text-sm">{match.signal}</p>
                        </div>
                        <div className="pt-2 border-t">
                          <p className="text-xs font-semibold text-muted-foreground mb-1">
                            Why This Matters
                          </p>
                          <p className="text-sm text-muted-foreground">
                            This risk pattern has appeared in {match.occurrence_count} NYC
                            DDC projects over the past 3 years, with an average QC score
                            of {(match.qc_score * 100).toFixed(0)}%. The matched keywords
                            in your description include:{' '}
                            <span className="font-medium text-foreground">
                              {match.matched_keywords?.join(', ') || 'multiple indicators'}
                            </span>
                            .
                          </p>
                        </div>
                      </CardContent>
                    )}
                  </Card>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {identifyMutation.isSuccess && matches.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <Card>
              <CardContent className="pt-6 text-center">
                <p className="text-muted-foreground">
                  No similar historical risks found. This appears to be a unique project
                  profile.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
