import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { useSupabaseAuth } from '@/contexts/SupabaseAuthContext';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useState } from 'react';
import { Plus, ExternalLink, Archive, ArchiveRestore, Copy, BarChart3, Link2, Sparkles } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import { Navbar } from '@/components/navbar';

interface DashboardForm {
  id: string;
  title: string;
  description: string | null;
  originalUrl: string;
  beautifiedUrl: string;
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
  isAnonymous: boolean;
}

interface FormStats {
  sessions: number;
  submissions: number;
  completionRate: number;
}

export default function Dashboard() {
  const [, navigate] = useLocation();
  const { user, signOut } = useSupabaseAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'active' | 'archived'>('active');

  const { data: forms, isLoading } = useQuery<DashboardForm[]>({
    queryKey: ['/api/forms/my-forms'],
    enabled: !!user,
  });

  // Fetch stats for all forms
  const { data: allStats } = useQuery<Record<string, FormStats>>({
    queryKey: ['/api/forms/all-stats'],
    enabled: !!user && !!forms && forms.length > 0,
  });

  // Check premium status
  const { data: subscriptionData } = useQuery<{ isPremium: boolean }>({
    queryKey: ['/api/subscription/status'],
    enabled: !!user,
  });
  const isPremium = subscriptionData?.isPremium || false;

  const archiveMutation = useMutation({
    mutationFn: async ({ formId, archive }: { formId: string; archive: boolean }) => {
      const response = await apiRequest('PATCH', `/api/forms/${formId}/archive`, { is_archived: archive });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/forms/my-forms'] });
      toast({ title: 'Success', description: 'Form updated' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update form', variant: 'destructive' });
    },
  });

  const handleLogout = async () => {
    try {
      await signOut();
      navigate('/');
    } catch (error: any) {
      toast({ title: 'Error', description: 'Failed to log out', variant: 'destructive' });
    }
  };

  const handleCopyLink = (e: React.MouseEvent, beautifiedUrl: string) => {
    e.stopPropagation();
    const fullLink = `${window.location.origin}${beautifiedUrl}?embed=false`;
    navigator.clipboard.writeText(fullLink);
    toast({ title: 'Copied!', description: 'Form link copied to clipboard' });
  };

  if (!user) {
    navigate('/signup');
    return null;
  }

  const activeForms = forms?.filter(f => !f.isArchived) || [];
  const archivedForms = forms?.filter(f => f.isArchived) || [];
  const displayedForms = activeTab === 'active' ? activeForms : archivedForms;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 pt-24 pb-16">
        {/* Header */}
        <div className="flex justify-between items-center mb-8 animate-fade-in-up">
          <div>
            <h1 className="text-3xl font-bold text-foreground" data-testid="text-dashboard-title">
              My Forms
            </h1>
            <p className="text-muted-foreground mt-1">
              Manage your beautified Google Forms
            </p>
          </div>
          <div className="flex gap-4">
            <Button
              onClick={() => navigate('/')}
              variant="outline"
              data-testid="button-create-form"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create New Form
            </Button>
          </div>
        </div>

        {/* Upgrade Banner — show for all free users */}
        {!isPremium && (
          <div className="mb-6 rounded-xl border border-primary/20 bg-accent p-4 flex items-center justify-between animate-fade-in-up anim-delay-75">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Sparkles className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Upgrade to Pro</p>
                <p className="text-xs text-muted-foreground">Remove the Fyll watermark, unlock unlimited active forms, and access advanced analytics.</p>
              </div>
            </div>
            <Button
              onClick={() => navigate('/pricing')}
              size="sm"
              className="shrink-0"
            >
              Upgrade Now
            </Button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-muted rounded-lg p-1 w-fit animate-fade-in-up anim-delay-100">
          <button
            onClick={() => setActiveTab('active')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'active'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
              }`}
            data-testid="tab-active"
          >
            Active ({activeForms.length})
          </button>
          <button
            onClick={() => setActiveTab('archived')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'archived'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
              }`}
            data-testid="tab-archived"
          >
            Archived ({archivedForms.length})
          </button>
        </div>

        {/* Forms Grid */}
        {isLoading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="text-muted-foreground mt-4">Loading your forms...</p>
          </div>
        ) : displayedForms.length === 0 ? (
          <Card className="p-12 text-center animate-scale-in">
            <div className="max-w-md mx-auto">
              <div className="w-16 h-16 bg-accent rounded-full flex items-center justify-center mx-auto mb-4">
                {activeTab === 'active' ? (
                  <Link2 className="w-8 h-8 text-primary" />
                ) : (
                  <Archive className="w-8 h-8 text-muted-foreground" />
                )}
              </div>
              <h2 className="text-xl font-semibold text-foreground mb-2">
                {activeTab === 'active' ? 'No active forms' : 'No archived forms'}
              </h2>
              <p className="text-muted-foreground mb-6">
                {activeTab === 'active'
                  ? 'Create your first beautiful form to get started'
                  : 'Forms you archive will appear here'}
              </p>
              {activeTab === 'active' && (
                <Button onClick={() => navigate('/')} data-testid="button-create-first">
                  <Plus className="w-4 h-4 mr-2" />
                  Create Your First Form
                </Button>
              )}
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedForms.map((form, i) => {
              const stats = allStats?.[form.id];
              return (
                <Card
                  key={form.id}
                  className="p-5 hover-lift group animate-fade-in-up"
                  style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}
                  data-testid={`card-form-${form.id}`}
                >
                  {/* Title + description */}
                  <div className="mb-3">
                    <h3 className="text-lg font-semibold text-foreground line-clamp-1 transition-colors group-hover:text-primary" data-testid={`text-form-title-${form.id}`}>
                      {form.title || 'Untitled Form'}
                    </h3>
                    {form.description && (
                      <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                        {form.description}
                      </p>
                    )}
                  </div>

                  {/* Stats row */}
                  <div className="flex gap-4 mb-4 py-2 border-y border-border">
                    <div className="text-center flex-1">
                      <p className="text-lg font-bold text-foreground">{stats?.submissions ?? '–'}</p>
                      <p className="text-xs text-muted-foreground">Submissions</p>
                    </div>
                    <div className="text-center flex-1">
                      <p className="text-lg font-bold text-foreground">
                        {stats?.completionRate != null ? `${stats.completionRate}%` : '–'}
                      </p>
                      <p className="text-xs text-muted-foreground">Completion</p>
                    </div>
                  </div>

                  {/* Actions row */}
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-1.5"
                      onClick={() => window.open(`${form.beautifiedUrl || `/form/${form.id}`}?embed=false`, '_blank')}
                      data-testid={`button-open-${form.id}`}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open
                    </Button>
                    {form.beautifiedUrl && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={(e) => handleCopyLink(e, form.beautifiedUrl)}
                        data-testid={`button-copy-${form.id}`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/analytics/${form.id}`);
                      }}
                      data-testid={`button-analytics-${form.id}`}
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 text-muted-foreground"
                      onClick={(e) => {
                        e.stopPropagation();
                        archiveMutation.mutate({ formId: form.id, archive: !form.isArchived });
                      }}
                      data-testid={`button-archive-${form.id}`}
                    >
                      {form.isArchived ? (
                        <ArchiveRestore className="w-3.5 h-3.5" />
                      ) : (
                        <Archive className="w-3.5 h-3.5" />
                      )}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
