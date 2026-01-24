import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { useEffect } from 'react';
import { useSupabaseAuth } from '@/contexts/SupabaseAuthContext';
import { openCheckout } from '@/lib/paddle';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Plus, ExternalLink, Archive, Clock, Link2, Users, MousePointerClick, FileText, Activity, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';

interface DashboardSummary {
  totals: {
    totalLinks: number;
    totalSessions: number;
    totalViews: number;
    totalSubmissions: number;
    completionRate: number;
    clickThroughRate: number;
  };
  recentActivity: Array<{
    formId: string;
    formTitle: string;
    eventType: string;
    timestamp: string;
  }>;
}

interface DashboardForm {
  id: string;
  title: string;
  originalUrl: string;
  beautifiedUrl: string;
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
  isAnonymous: boolean;
}

export default function Dashboard() {
  const [, navigate] = useLocation();
  const { user, signOut } = useSupabaseAuth();
  const { toast } = useToast();

  const { data: forms, isLoading: formsLoading, error: formsError } = useQuery<DashboardForm[]>({
    queryKey: ['/api/forms/my-forms'],
    enabled: !!user,
  });

  const { data: summaryData, isLoading: summaryLoading, error: summaryError, refetch: refetchSummary } = useQuery<{ success: boolean; data: DashboardSummary }>({
    queryKey: ['/api/dashboard/summary'],
    enabled: !!user,
  });

  const summary = summaryData?.data;

  useEffect(() => {
    // Check for pending plan selection after login
    const pendingPlan = localStorage.getItem('pendingPlan');
    if (pendingPlan && user) {
      // Clear the pending plan immediately to prevent repeated triggers
      localStorage.removeItem('pendingPlan');
      const pendingBilling = localStorage.getItem('pendingBilling');
      localStorage.removeItem('pendingBilling');
      
      if (pendingPlan === 'starter') {
        // Trigger Paddle checkout for Starter plan
        // Monthly ($15): pri_01kfpmbtdstckzp6e6wkqssgp7
        // Yearly ($120): pri_01kfpmbtgpt1cdr460771nrze2
        const priceId = pendingBilling === 'yearly' 
            ? 'pri_01kfpmbtgpt1cdr460771nrze2' 
            : 'pri_01kfpmbtdstckzp6e6wkqssgp7';
            
        openCheckout(priceId, user.email, user.id);
      } else if (pendingPlan === 'free') {
        // Already handled by default, just show a welcome message potentially
        toast({
          title: 'Welcome to your Free Account',
          description: 'You can create up to 3 forms.',
        });
      }
    }

    // Check for pending form claim
    const pendingClaim = localStorage.getItem('pendingClaim');
    if (pendingClaim && user) {
      localStorage.removeItem('pendingClaim');
      
      apiRequest('POST', '/api/forms/claim', { formId: pendingClaim })
        .then(() => {
          toast({
            title: 'Form Claimed',
            description: 'You have successfully claimed the form.',
          });
          refetchSummary();
        })
        .catch((err) => {
          toast({
            title: 'Failed to claim form',
            description: err.message,
            variant: 'destructive',
          });
        });
    }
  }, [user, toast, refetchSummary]);

  const handleLogout = async () => {
    try {
      await signOut();
      navigate('/');
    } catch (error: any) {
      toast({
        title: 'Error',
        description: 'Failed to log out',
        variant: 'destructive'
      });
    }
  };

  if (!user) {
    navigate('/login');
    return null;
  }

  if (formsError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <Card className="p-12 text-center">
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Unable to load dashboard</h2>
            <p className="text-gray-600">Please refresh the page or try again later.</p>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900" data-testid="text-dashboard-title">
              My Forms
            </h1>
            <p className="text-gray-600 mt-1">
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
            <Button
              onClick={handleLogout}
              variant="outline"
              data-testid="button-logout"
            >
              Log Out
            </Button>
          </div>
        </div>

        {/* Summary Metrics */}
        {summaryError ? (
          <div className="mb-8">
            <Card className="p-6 border-red-200 bg-red-50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 text-red-700">
                  <AlertCircle className="w-5 h-5" />
                  <p className="font-medium">Failed to load dashboard summary</p>
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => refetchSummary()}
                  className="bg-white border-red-200 hover:bg-red-50 text-red-700"
                >
                  Retry
                </Button>
              </div>
            </Card>
          </div>
        ) : summaryLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {[...Array(4)].map((_, i) => (
              <Card key={i} className="p-6 animate-pulse">
                <div className="h-10 w-10 bg-gray-200 rounded-full mb-4"></div>
                <div className="h-4 w-24 bg-gray-200 rounded mb-2"></div>
                <div className="h-8 w-16 bg-gray-200 rounded"></div>
              </Card>
            ))}
          </div>
        ) : summary && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <Card className="p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-indigo-100 text-indigo-600 rounded-full">
                  <Link2 className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Total Links</p>
                  <h3 className="text-2xl font-bold">{summary.totals.totalLinks}</h3>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-blue-100 text-blue-600 rounded-full">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Total Sessions</p>
                  <h3 className="text-2xl font-bold">{summary.totals.totalSessions}</h3>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-green-100 text-green-600 rounded-full">
                  <MousePointerClick className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Click Rate</p>
                  <h3 className="text-2xl font-bold">{summary.totals.clickThroughRate}%</h3>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-purple-100 text-purple-600 rounded-full">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Submissions</p>
                  <h3 className="text-2xl font-bold">{summary.totals.totalSubmissions}</h3>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* Recent Activity */}
        {summary && summary.recentActivity.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
              <Activity className="w-5 h-5 mr-2" />
              Recent Activity
            </h2>
            <Card className="overflow-hidden">
              <div className="divide-y divide-gray-100">
                {summary.recentActivity.map((activity, index) => (
                  <div key={index} className="p-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className={`p-2 rounded-full ${
                        activity.eventType === 'form_submitted' ? 'bg-green-100 text-green-600' :
                        activity.eventType === 'page_view' ? 'bg-blue-100 text-blue-600' :
                        'bg-gray-100 text-gray-600'
                      }`}>
                        {activity.eventType === 'form_submitted' ? <FileText className="w-4 h-4" /> :
                         activity.eventType === 'page_view' ? <Users className="w-4 h-4" /> :
                         <Activity className="w-4 h-4" />}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{activity.formTitle}</p>
                        <p className="text-sm text-gray-500 capitalize">{activity.eventType.replace(/_/g, ' ')}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-500">
                        {format(new Date(activity.timestamp), 'MMM d, h:mm a')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* Forms Grid */}
        {formsLoading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="text-gray-600 mt-4">Loading your forms...</p>
          </div>
        ) : !forms || forms.length === 0 ? (
          <Card className="p-12 text-center">
            <div className="max-w-md mx-auto">
              <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Link2 className="w-8 h-8 text-indigo-600" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">
                No forms yet
              </h2>
              <p className="text-gray-600 mb-6">
                Create your first beautiful form to get started
              </p>
              <Button onClick={() => navigate('/')} data-testid="button-create-first">
                <Plus className="w-4 h-4 mr-2" />
                Create Your First Form
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {forms.map((form) => (
              <Card
                key={form.id}
                className="p-6 hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => navigate(`/form/${form.id}`)}
                data-testid={`card-form-${form.id}`}
              >
                <div className="flex justify-between items-start mb-4">
                  <h3 className="text-lg font-semibold text-gray-900 line-clamp-2" data-testid={`text-form-title-${form.id}`}>
                    {form.title || 'Untitled Form'}
                  </h3>
                  {form.isArchived && (
                    <Badge variant="secondary">
                      <Archive className="w-3 h-3 mr-1" />
                      Archived
                    </Badge>
                  )}
                </div>

                <div className="space-y-2 text-sm text-gray-600">
                  <div className="flex items-center gap-2">
                    <ExternalLink className="w-4 h-4 flex-shrink-0" />
                    <a
                      href={form.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-indigo-600 truncate"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Original Form
                    </a>
                  </div>

                  {form.beautifiedUrl && (
                    <div className="flex items-center gap-2">
                      <Link2 className="w-4 h-4 flex-shrink-0" />
                      <a
                        href={form.beautifiedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-indigo-600 truncate"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Beautified Link
                      </a>
                    </div>
                  )}

                  <div className="pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full text-indigo-600 border-indigo-200 hover:bg-indigo-50"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/analytics/${form.id}`);
                      }}
                    >
                      <span className="mr-2">📊</span> View Analytics
                    </Button>
                  </div>


                  <div className="flex items-center gap-2 pt-2 border-t">
                    <Clock className="w-4 h-4 flex-shrink-0" />
                    <span>
                      Created {format(new Date(form.createdAt), 'MMM d, yyyy')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 flex-shrink-0" />
                    <span>
                      Updated {format(new Date(form.updatedAt || form.createdAt), 'MMM d, yyyy')}
                    </span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
