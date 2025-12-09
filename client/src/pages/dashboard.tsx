import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { useSupabaseAuth } from '@/contexts/SupabaseAuthContext';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Plus, ExternalLink, Archive, Clock, Link2 } from 'lucide-react';
import { format } from 'date-fns';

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

  const { data: forms, isLoading } = useQuery<DashboardForm[]>({
    queryKey: ['/api/forms/my-forms'],
    enabled: !!user,
  });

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

        {/* Forms Grid */}
        {isLoading ? (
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
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
