import { useParams, useLocation } from "wouter";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { FormQuestion } from "@/components/form-question";
import { LoadingOverlay } from "@/components/loading-overlay";
import { ErrorModal } from "@/components/error-modal";
import { FyllBranding } from "@/components/fyll-branding";
import { apiRequest } from "@/lib/queryClient";
import { useTheme } from "@/lib/theme-context";
import { analytics } from "@/lib/analytics";
import { Clock } from "lucide-react";
import type { Question, Form, FormSection } from "@shared/schema";

export default function GuestFormDisplay() {
  const { token } = useParams();
  const [, navigate] = useLocation();
  const [showIntroPage, setShowIntroPage] = useState(true);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const { applyTheme } = useTheme();

  const { data, isLoading, error: queryError } = useQuery<{ form: Form; questions: Question[]; expiresAt: string }>({
    queryKey: ["/api/guest", token],
    enabled: !!token,
  });

  const submitMutation = useMutation({
    mutationFn: async (formAnswers: Record<string, string | string[]>) => {
      const response = await apiRequest("POST", "/api/submit", {
        formId: data?.form.id,
        answers: formAnswers
      });
      return response.json();
    },
    onSuccess: () => {
      const resolvedFormId = data?.form?.id;
      if (resolvedFormId) {
        analytics.trackFormSubmitted(resolvedFormId);
      }
      navigate("/thank-you");
    },
    onError: (error: any) => {
      const errorMessage = error.message || "Failed to submit form. Please try again.";
      console.error("Form submission error:", error);

      if (errorMessage.includes("network") || errorMessage.includes("fetch")) {
        setError("Network connection error. Please check your internet connection and try again.");
      } else if (errorMessage.includes("rate limit") || errorMessage.includes("too many")) {
        setError("You're sending requests too quickly. Please wait a moment and try again.");
      } else if (errorMessage.includes("validation") || errorMessage.includes("invalid")) {
        setError("Some of your answers appear to be invalid. Please review and try again.");
      } else {
        setError(errorMessage);
      }
    }
  });

  const form: Form | undefined = data?.form;
  const questions: Question[] = data?.questions || [];
  const sections: FormSection[] = form?.sections || [];
  const expiresAt = data?.expiresAt ? new Date(data.expiresAt) : null;

  // Apply stored theme when form loads
  useEffect(() => {
    if (form?.theme) {
      applyTheme(form.theme);
    }
  }, [form?.theme, applyTheme]);

  useEffect(() => {
    if (form?.id) {
      analytics.trackFormView(form.id);
    }
  }, [form?.id]);

  // Section-based navigation logic
  const hasMultipleSections = sections.length > 1;
  const currentSection = hasMultipleSections ? sections[currentSectionIndex] : null;

  let sectionQuestions: Question[];
  if (hasMultipleSections && currentSection) {
    sectionQuestions = questions.filter(q => q.sectionId === currentSection.id);
    if (sectionQuestions.length === 0) {
      const sectionsWithQuestions = sections.filter(section =>
        questions.some(q => q.sectionId === section.id)
      );
      if (sectionsWithQuestions.length > 0) {
        const correctedSectionIndex = sections.findIndex(s => s.id === sectionsWithQuestions[0].id);
        if (correctedSectionIndex !== -1 && correctedSectionIndex !== currentSectionIndex) {
          setCurrentSectionIndex(correctedSectionIndex);
          sectionQuestions = questions.filter(q => q.sectionId === sectionsWithQuestions[0].id);
        }
      } else {
        sectionQuestions = questions;
      }
    }
  } else {
    sectionQuestions = questions;
  }

  const currentQuestion = sectionQuestions[currentQuestionIndex];

  useEffect(() => {
    if (!form || !currentQuestion) return;
    const globalIndex = questions.findIndex(q => q.id === currentQuestion.id);
    const stepIndex = globalIndex >= 0 ? globalIndex : currentQuestionIndex;
    analytics.track('view_question', {
      formId: form.id,
      stepIndex,
      questionId: currentQuestion.id
    });
  }, [form?.id, currentQuestion?.id, currentQuestionIndex, questions.length]);

  // Progress calculation
  let progress: number;
  if (hasMultipleSections && currentSection) {
    const sectionsCompleted = currentSectionIndex;
    const totalSections = sections.length;
    const overallProgress = ((sectionsCompleted + (currentQuestionIndex + 1) / sectionQuestions.length) / totalSections) * 100;
    progress = overallProgress;
  } else {
    progress = ((currentQuestionIndex + 1) / questions.length) * 100;
  }

  const isLastQuestionInSection = currentQuestionIndex === sectionQuestions.length - 1;
  const isLastSection = currentSectionIndex === sections.length - 1;
  const isLastQuestion = !hasMultipleSections ? isLastQuestionInSection : (isLastQuestionInSection && isLastSection);

  const handleNext = async () => {
    if (isLastQuestionInSection && hasMultipleSections && !isLastSection) {
      setCurrentSectionIndex(prev => prev + 1);
      setCurrentQuestionIndex(0);
    } else if (isLastQuestion) {
      await submitMutation.mutateAsync(answers);
    } else {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    } else if (hasMultipleSections && currentSectionIndex > 0) {
      setCurrentSectionIndex(prev => prev - 1);
      const prevSectionQuestions = questions.filter(q => q.sectionId === sections[currentSectionIndex - 1].id);
      setCurrentQuestionIndex(prevSectionQuestions.length - 1);
    }
  };

  if (isLoading) {
    return (
      <LoadingOverlay
        isOpen={true}
        title="Loading Form"
        message="Please wait while we load your form..."
      />
    );
  }

  // Check if link expired or not found
  if (queryError || !data) {
    const errorMsg = queryError as any;
    const isExpired = errorMsg?.message?.includes('expired') || errorMsg?.message?.includes('not found');
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50">
        <div className="max-w-md w-full mx-4 text-center">
          <div className="bg-white rounded-2xl shadow-xl p-8">
            <Clock className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {isExpired ? "Link Expired" : "Link Not Found"}
            </h2>
            <p className="text-gray-600 mb-6">
              {isExpired
                ? "This guest link has expired. Guest links are valid for 24 hours from creation."
                : "This guest link could not be found or is no longer valid."}
            </p>
            <Button
              onClick={() => navigate("/")}
              data-testid="button-home"
            >
              Go to Homepage
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!form || !currentQuestion) {
    return null;
  }

  // Show intro page
  if (showIntroPage && form.introPage?.enabled) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50">
        <div className="max-w-2xl w-full mx-4">
          <div className="bg-white rounded-2xl shadow-xl p-8 md:p-12">
            <div className="mb-6">
              {expiresAt && (
                <div className="flex items-center gap-2 text-sm text-gray-600 mb-4 bg-blue-50 p-3 rounded-lg">
                  <Clock className="w-4 h-4" />
                  <span>This guest link expires {expiresAt.toLocaleString()}</span>
                </div>
              )}
              <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4" data-testid="text-form-title">
                {form.introPage.title || form.title}
              </h1>
              {form.introPage.description && (
                <p className="text-lg text-gray-600 whitespace-pre-wrap" data-testid="text-form-description">
                  {form.introPage.description}
                </p>
              )}
            </div>
            <Button
              size="lg"
              className="w-full"
              onClick={() => setShowIntroPage(false)}
              data-testid="button-start"
            >
              {form.introPage.buttonText || "Start Form"}
            </Button>
          </div>
        </div>
        <FyllBranding />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 py-12 px-4">
      <div className="max-w-2xl mx-auto">
        {expiresAt && (
          <div className="flex items-center gap-2 text-sm text-gray-600 mb-4 bg-blue-50 p-3 rounded-lg">
            <Clock className="w-4 h-4" />
            <span>This guest link expires {expiresAt.toLocaleString()}</span>
          </div>
        )}

        <div className="mb-6">
          <Progress value={progress} className="h-2" data-testid="progress-bar" />
          <p className="text-sm text-gray-600 mt-2" data-testid="text-progress">
            Question {currentQuestionIndex + 1} of {sectionQuestions.length}
            {hasMultipleSections && ` (Section ${currentSectionIndex + 1}/${sections.length})`}
          </p>
        </div>

        {hasMultipleSections && currentSection && (
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-gray-800" data-testid={`text-section-title-${currentSection.id}`}>
              {currentSection.title}
            </h2>
            {currentSection.description && (
              <p className="text-gray-600 mt-1" data-testid={`text-section-description-${currentSection.id}`}>
                {currentSection.description}
              </p>
            )}
          </div>
        )}

        <FormQuestion
          question={currentQuestion}
          value={answers[currentQuestion.field_name || currentQuestion.fieldName || currentQuestion.id] || (currentQuestion.type === 'checkboxes' ? [] : '')}
          onChange={(value) => {
            const fieldName = currentQuestion.field_name || currentQuestion.fieldName || currentQuestion.id;
            setAnswers(prev => ({
              ...prev,
              [fieldName]: value
            }));
          }}
          onNext={handleNext}
          onPrevious={handlePrevious}
          canGoBack={currentQuestionIndex > 0 || currentSectionIndex > 0}
          isLastQuestion={isLastQuestion}
        />
      </div>

      {error && (
        <ErrorModal
          isOpen={!!error}
          title="Error"
          message={error}
          onClose={() => setError(null)}
        />
      )}

      <FyllBranding />
    </div>
  );
}
