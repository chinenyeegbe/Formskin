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
import { ShareModal } from "@/components/share-modal";
import { EmbedModal } from "@/components/embed-modal";
import { ArrowLeft, Settings, Clock } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import type { Form, Question } from "@shared/schema";
import { analytics } from "@/lib/analytics";

export default function FormCustomization() {
  const { formId } = useParams();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [showCreatorSignup, setShowCreatorSignup] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showEmbedModal, setShowEmbedModal] = useState(false);
  const [signupContext, setSignupContext] = useState<"afterCreation" | "beforeSharing" | "beforeExpiry" | "afterSharing">("beforeSharing");

  const [selectedTheme, setSelectedTheme] = useState("indigo");
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const { applyTheme } = useTheme();

  const { data, isLoading } = useQuery<{ success: boolean; data: { form: Form; questions: Question[] } }>({
    queryKey: ["/api/forms", formId],
    enabled: !!formId,
  });

  const form: Form | undefined = data?.data?.form;
  const questions: Question[] = data?.data?.questions || [];

  useEffect(() => {
    if (form?.theme && form.theme !== selectedTheme) {
      setSelectedTheme(form.theme);
      applyTheme(form.theme);
      return;
    }
    applyTheme(selectedTheme);
  }, [form?.theme, selectedTheme, applyTheme]);

  const updateFormMutation = useMutation({
    mutationFn: async (updates: { theme?: string; introPage?: any; title?: string; description?: string }) => {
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
    setSelectedTheme(theme);
    if (theme === 'custom') {
      // Get the custom color from the CustomizationSidebar component
      const customColorInput = document.querySelector('input[type="color"]') as HTMLInputElement;
      const customColor = customColorInput?.value || '#6366f1';
      applyTheme(theme, customColor);
    } else {
      applyTheme(theme);
    }
    updateFormMutation.mutate({ theme });
    if (formId) {
      analytics.trackFormCustomized(formId, theme);
    }
  };

  const handleShareClick = () => {
    setShowShareModal(true);
  };

  const handleEmbedClick = () => {
    setShowEmbedModal(true);
  };

  const handleEmbedCodeCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({
      title: "Code copied",
      description: "Embed code has been copied to your clipboard."
    });
  };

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
    const startPath = form?.beautified_url || `/form/${formId}`;
    window.open(startPath, '_blank');
  };

  const handleGoBack = () => {
    navigate("/");
  };

  const handleShowSignupPrompt = () => {
    if (!user) {
      setSignupContext("afterSharing");
      setShowCreatorSignup(true);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-600">Loading form...</p>
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center p-8">
          <p className="text-gray-600 mb-4">Form not found</p>
          <Button onClick={handleGoBack}>Go Back</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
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
                onClick={() => {
                  setSignupContext("beforeSharing");
                  setShowCreatorSignup(true);
                }}
                className="ml-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg transition-colors flex-shrink-0"
                data-testid="button-save-form-banner"
              >
                Save Form
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-white border-b border-gray-200">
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
                <h1 className="text-xl font-semibold text-gray-900">{form.title}</h1>
                <p className="text-sm text-gray-600">Customize and share your form</p>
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
            form={form}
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
            onShareClick={handleShareClick}
            onEmbedClick={handleEmbedClick}
            onIntroPageChange={handleIntroPageChange}
            onEndPageChange={handleEndPageChange}
            onFormDetailsChange={handleFormDetailsChange}
            onStartForm={handleStartForm}
            onShowSignupPrompt={handleShowSignupPrompt}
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
            <div className="sr-only">
              <SheetTitle>Customize Form</SheetTitle>
              <SheetDescription>Adjust your form theme and settings</SheetDescription>
            </div>
            <CustomizationSidebar
              form={form}
              selectedTheme={selectedTheme}
              onThemeChange={handleThemeChange}
              onShareClick={handleShareClick}
              onEmbedClick={handleEmbedClick}
              onIntroPageChange={handleIntroPageChange}
              onEndPageChange={handleEndPageChange}
              onFormDetailsChange={handleFormDetailsChange}
              onStartForm={handleStartForm}
              onShowSignupPrompt={handleShowSignupPrompt}
            />
          </SheetContent>
        </Sheet>
      </div>

      {/* Touchpoint C2: Creator signup modal */}
      <CreatorSignupModal
        isOpen={showCreatorSignup}
        onClose={() => setShowCreatorSignup(false)}
        context={signupContext}
        formTitle={form?.title}
        formId={formId}
      />

      <ShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        shareLink={`${window.location.origin}${form?.beautified_url || `/form/${formId}`}`}
        formTitle={form?.title || 'Form'}
      />

      <EmbedModal
        isOpen={showEmbedModal}
        onClose={() => setShowEmbedModal(false)}
        formId={formId || ''}
        baseUrl={window.location.origin}
        onCopy={handleEmbedCodeCopy}
      />
    </div>
  );
}
