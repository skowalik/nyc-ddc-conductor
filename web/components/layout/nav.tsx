'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Moon, Sun, Play } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const navItems = [
  { href: '/', label: 'Dashboard', exact: true },
  { href: '/sme-review', label: 'SME Review', exact: true },
  { href: '/golden', label: 'Golden Library', exact: true },
  { href: '/identify', label: 'Identify Risks', exact: true },
  { href: '/projects', label: 'Projects', exact: false },
  { href: '/forecast', label: 'Forecast', exact: true },
];

export function Nav() {
  const pathname = usePathname();
  const { setTheme } = useTheme();
  const [triggerOpen, setTriggerOpen] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [isTriggering, setIsTriggering] = useState(false);

  const handleTrigger = async () => {
    if (!projectId.trim()) {
      toast.error('Please enter a project ID');
      return;
    }

    setIsTriggering(true);
    try {
      const result = await api.triggerPipeline(projectId);
      toast.success(`Pipeline triggered: ${result.workflow_id}`);
      setTriggerOpen(false);
      setProjectId('');
    } catch {
      toast.error('Failed to trigger pipeline');
    } finally {
      setIsTriggering(false);
    }
  };

  return (
    <>
      <nav className="border-b bg-card sticky top-0 z-50">
        <div className="container mx-auto px-4">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-8">
              <Link href="/" className="flex items-center gap-2">
                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 32 32"
                  fill="none"
                  className="text-primary"
                >
                  <path
                    d="M4 16L16 4L28 16M8 12V24H12V18H20V24H24V12"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="font-semibold text-lg">NYC DDC</span>
              </Link>

              <div className="hidden md:flex items-center gap-1">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'px-4 py-2 rounded-md text-sm font-medium transition-colors',
                      pathname === item.href || (!item.exact && pathname.startsWith(item.href))
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                    )}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="default"
                size="sm"
                onClick={() => setTriggerOpen(true)}
                className="hidden md:flex"
              >
                <Play className="w-4 h-4 mr-2" />
                Trigger Pipeline
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger>
                  <Button variant="ghost" size="icon">
                    <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                    <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                    <span className="sr-only">Toggle theme</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setTheme('light')}>
                    Light
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setTheme('dark')}>
                    Dark
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setTheme('system')}>
                    System
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </nav>

      <Dialog open={triggerOpen} onOpenChange={setTriggerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Trigger Risk Extraction Pipeline</DialogTitle>
            <DialogDescription>
              Enter a project ID to start a new risk extraction workflow.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Input
              placeholder="e.g., BK-2024-047"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleTrigger();
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTriggerOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleTrigger} disabled={isTriggering}>
              {isTriggering ? 'Triggering...' : 'Trigger'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
