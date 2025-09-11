import { useParams, useLocation } from "wouter";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { useTheme } from "@/lib/theme-context";
import { useToast } from "@/hooks/use-toast";
import { FormPreview } from "@/components/form-preview/FormPreview";
import { CustomizationSidebar } from "@/components/customization/CustomizationSidebar";
import { ArrowLeft } from "lucide-react";
import type { Form, Question } from "@shared/schema";

export default function FormCustomization() {
  const { formId } = useParams();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  
  // Extract theme from URL parameters or default to indigo
  const urlParams = new URLSearchParams(window.location.search);
  const themeParam = urlParams.get('theme');
  const [selectedTheme, setSelectedTheme] = useState(themeParam || "indigo");
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const { applyTheme } = useTheme();

  const { data, isLoading } = useQuery<{ form: Form; questions: Question[] }>({
    queryKey: ["/api/forms", formId],
    enabled: !!formId,
  });

  const form: Form | undefined = data?.form;
  const questions: Question[] = data?.questions || [];

  // Apply theme from URL when page loads
  useEffect(() => {
    if (themeParam) {
      applyTheme(themeParam);
    } else {
      applyTheme(selectedTheme);
    }
  }, [themeParam, selectedTheme, applyTheme]);

  const updateFormMutation = useMutation({
    mutationFn: async (updates: { theme: string; introPage?: any }) => {
      const response = await apiRequest("PATCH", `/api/forms/${formId}/customize`, updates);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Form updated",
        description: "Your customizations have been saved."
      });
    }
  });

  const handleThemeChange = (theme: string) => {
    setSelectedTheme(theme);
    applyTheme(theme);
  };

  const handleShareLinkCopy = (link: string) => {
    navigator.clipboard.writeText(link);
    toast({
      title: "Link copied",
      description: "Share link has been copied to your clipboard."
    });
  };

  const handleEmbedCodeCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({
      title: "Code copied",
      description: "Embed code has been copied to your clipboard."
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
      {/* Mobile-responsive layout */}
      <div className="flex flex-col lg:flex-row h-[calc(100vh-4rem)]">
        {/* Preview Section - Takes full width on mobile, left side on desktop */}
        <div className="flex-1 p-3 sm:p-6 overflow-y-auto min-h-[50vh] lg:min-h-0">
          <FormPreview
            form={form}
            questions={questions}
            theme={selectedTheme}
            currentQuestionIndex={currentQuestionIndex}
            onQuestionClick={setCurrentQuestionIndex}
          />
        </div>

        {/* Customization Sidebar - Full width on mobile, sidebar on desktop */}
        <div className="lg:w-80 xl:w-96 border-t lg:border-t-0 lg:border-l border-gray-200">
          <CustomizationSidebar
            form={form}
            selectedTheme={selectedTheme}
            onThemeChange={handleThemeChange}
            onShareLinkCopy={handleShareLinkCopy}
            onEmbedCodeCopy={handleEmbedCodeCopy}
            onIntroPageChange={handleIntroPageChange}
            onEndPageChange={handleEndPageChange}
            onStartForm={handleStartForm}
          />
        </div>
      </div>
    </div>
  );
}
