import { useParams, useLocation } from "wouter";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { useTheme } from "@/lib/theme-context";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth-context";
import { FormPreview } from "@/components/form-preview/FormPreview";
import { CustomizationSidebar } from "@/components/customization/CustomizationSidebar";
import { CreatorSignupModal } from "@/components/creator-signup-modal";
import { PublishModal } from "@/components/publish-modal";
import { ArrowLeft, Settings, Clock, Sparkles } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import type { Form, Question } from "@shared/schema";
import { analytics } from "@/lib/analytics";

export default function FormCustomization() {
  const { formId } = useParams();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [showCreatorSignup, setShowCreatorSignup] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);

  const { data: subscriptionData } = useQuery<{ isPremium: boolean }>({
    queryKey: ['/api/subscription/status'],
    enabled: !!user,
  });
  const isPremium = subscriptionData?.isPremium || false;

  // Extract theme from URL parameters or default to indigo
  const urlParams = new URLSearchParams(window.location.search);
  const themeParam = urlParams.get('theme');
  const [selectedTheme, setSelectedTheme] = useState(themeParam || "indigo");
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [liveTitle, setLiveTitle] = useState<string | null>(null);
  const [liveDescription, setLiveDescription] = useState<string | null>(null);
  const { applyTheme } = useTheme();

  const { data, isLoading } = useQuery<{ success: boolean; data: { form: Form; questions: Question[] } }>({
    queryKey: ["/api/forms", formId],
    queryFn: async () => {
      // Check sessionStorage first for drafts
      const draft = sessionStorage.getItem(`draft_form_${formId}`);
      if (draft) {
        try {
          const parsed = JSON.parse(draft);
          return { success: true, data: parsed };
        } catch (e) {
          console.error("Failed to parse draft form", e);
        }
      }

      // Fallback to API
      const res = await apiRequest("GET", `/api/forms/${formId}`);
      return res.json();
    },
    enabled: !!formId,
  });

  const form: Form | undefined = data?.data?.form;
  const questions: Question[] = data?.data?.questions || [];

  // Apply theme from URL when page loads
  useEffect(() => {
    let themeToApply = themeParam || selectedTheme;
    if (themeToApply.startsWith('custom_')) {
      applyTheme('custom', `#${themeToApply.slice(7)}`);
    } else {
      applyTheme(themeToApply);
    }
  }, [themeParam, selectedTheme, applyTheme]);

  const updateFormMutation = useMutation({
    mutationFn: async (updates: { theme?: string; introPage?: any; title?: string; description?: string }) => {
      const draftKey = `draft_form_${formId}`;
      const draft = sessionStorage.getItem(draftKey);

      if (draft) {
        // Update in sessionStorage instead of API
        const parsed = JSON.parse(draft);

        // Apply updates
        if (updates.theme) parsed.form.theme = updates.theme;
        if (updates.introPage !== undefined) parsed.form.intro_page = updates.introPage;
        if (updates.title !== undefined) parsed.form.title = updates.title;
        if (updates.description !== undefined) parsed.form.description = updates.description;

        sessionStorage.setItem(draftKey, JSON.stringify(parsed));
        return { success: true, data: parsed };
      }

      const response = await apiRequest("PATCH", `/api/forms/${formId}/customize`, updates);
      return response.json();
    },
    onSuccess: () => {
      // Invalidate and refetch the form data to update the preview
      queryClient.invalidateQueries({ queryKey: ["/api/forms", formId] });
      // Also invalidate guest form queries to ensure shared forms show updated data
      queryClient.invalidateQueries({ queryKey: ["/api/guest"] });
      toast({
        title: "Form updated",
        description: "Your customizations have been saved."
      });
    }
  });

  const handleThemeChange = (theme: string) => {
    let finalTheme = theme;
    if (theme === 'custom') {
      // Get the custom color from the CustomizationSidebar component
      const customColorInput = document.querySelector('input[type="color"]') as HTMLInputElement;
      const customColor = customColorInput?.value || '#6366f1';
      finalTheme = `custom_${customColor.replace('#', '')}`;
      setSelectedTheme(finalTheme);
      applyTheme('custom', customColor);
    } else {
      setSelectedTheme(theme);
      applyTheme(theme);
    }

    // Actually save the theme so it persists on shared/published links
    updateFormMutation.mutate({ theme: finalTheme });
  };

  // Generate guest link removed (now handled in publish modal)

  const handleFormDetailsChange = (details: { title?: string; description?: string }) => {
    updateFormMutation.mutate({
      title: details.title,
      description: details.description
    });
  };

  const handleIntroPageChange = (enabled: boolean, data?: any) => {
    const introPage = enabled ? {
      enabled: true,
      ...data
    } : { enabled: false };

    updateFormMutation.mutate({
      theme: selectedTheme,
      introPage
    });
  };

  const handleEndPageChange = (enabled: boolean, data?: any) => {
    // Placeholder for future end page customization
    toast({
      title: "Coming soon",
      description: "Thank you page customization will be available soon."
    });
  };

  const handleStartForm = () => {
    navigate(`/form/${formId}?theme=${selectedTheme}`);
  };

  const handleGoBack = () => {
    navigate("/");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading form...</p>
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center p-8">
          <p className="text-muted-foreground mb-4">Form not found</p>
          <Button onClick={handleGoBack}>Go Back</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Touchpoint C2: Creator signup banner - Show if not authenticated and form is anonymous */}
      {!user && form?.is_anonymous && (
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-blue-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 flex-1">
                <Clock className="w-5 h-5 text-blue-600 flex-shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-blue-900">Create an account to save your theme preferences</p>
                  <p className="text-xs text-blue-700 mt-1">Your form expires in 24 hours. Sign up to save it forever and get analytics.</p>
                </div>
              </div>
              <button
                onClick={() => setShowCreatorSignup(true)}
                className="ml-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg transition-colors flex-shrink-0"
              >
                Save Form
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Touchpoint C3: Upgrade banner for free users in customizer */}
      {user && !isPremium && (
        <div className="bg-accent border-b border-primary/20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Sparkles className="w-5 h-5 text-primary flex-shrink-0" />
                <p className="text-sm font-medium text-accent-foreground">
                  Free Plan: Forms display a "Made with Fyll" watermark.
                </p>
              </div>
              <button
                onClick={() => navigate('/pricing')}
                className="ml-4 px-3 py-1.5 bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
              >
                Upgrade to Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-card border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleGoBack}
                className="flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
              <div>
                <h1 className="text-xl font-semibold text-foreground">{form.title}</h1>
                <p className="text-sm text-muted-foreground">Customize and share your form</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {/* Desktop layout with collapsible mobile sidebar */}
      <div className="flex h-[calc(100vh-4rem)]">
        {/* Preview Section */}
        <div className="flex-1 p-6 overflow-y-auto">
          <FormPreview
            form={{ ...form, title: liveTitle ?? form.title, description: liveDescription ?? form.description } as Form}
            questions={questions}
            theme={selectedTheme}
            currentQuestionIndex={currentQuestionIndex}
            onQuestionClick={setCurrentQuestionIndex}
          />
        </div>

        {/* Customization Sidebar - Hidden on mobile, shown as sidebar on desktop */}
        <div className="hidden md:block">
          <CustomizationSidebar
            form={form}
            selectedTheme={selectedTheme}
            onThemeChange={handleThemeChange}
            onIntroPageChange={handleIntroPageChange}
            onEndPageChange={handleEndPageChange}
            onFormDetailsChange={handleFormDetailsChange}
            onLiveDetailsChange={(details) => {
              if (details.title !== undefined) setLiveTitle(details.title);
              if (details.description !== undefined) setLiveDescription(details.description);
            }}
            onPublishShare={() => setShowPublishModal(true)}
          />
        </div>
      </div>

      {/* Mobile Customization Sheet */}
      <div className="md:hidden fixed bottom-6 right-6 z-50">
        <Sheet>
          <SheetTrigger asChild>
            <Button
              size="lg"
              className="rounded-full shadow-lg hover:shadow-xl transition-shadow"
              data-testid="button-mobile-customize"
            >
              <Settings className="w-5 h-5 mr-2" />
              Customize
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-full sm:w-96 p-0">
            <CustomizationSidebar
              form={form}
              selectedTheme={selectedTheme}
              onThemeChange={handleThemeChange}
              onIntroPageChange={handleIntroPageChange}
              onEndPageChange={handleEndPageChange}
              onFormDetailsChange={handleFormDetailsChange}
              onLiveDetailsChange={(details) => {
                if (details.title !== undefined) setLiveTitle(details.title);
                if (details.description !== undefined) setLiveDescription(details.description);
              }}
              onPublishShare={() => setShowPublishModal(true)}
            />
          </SheetContent>
        </Sheet>
      </div>

      {/* Touchpoint C2: Creator signup modal */}
      <CreatorSignupModal
        isOpen={showCreatorSignup}
        onClose={() => setShowCreatorSignup(false)}
        context="beforeSharing"
        formTitle={form.title}
        formId={form.id}
      />

      <PublishModal
        isOpen={showPublishModal}
        onClose={() => setShowPublishModal(false)}
        formId={form.id}
        formTitle={form.title}
        selectedTheme={selectedTheme}
        beautifiedUrl={(form as any)?.beautified_url || (form as any)?.beautifiedUrl}
        draftPayload={{ form, questions }}
      />
    </div>
  );
}
