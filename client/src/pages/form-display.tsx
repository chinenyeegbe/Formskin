import { useParams, useLocation } from "wouter";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { FormQuestion } from "@/components/form-question";
import { LoadingOverlay } from "@/components/loading-overlay";
import { ErrorModal } from "@/components/error-modal";
import { apiRequest } from "@/lib/queryClient";
import { useTheme } from "@/lib/theme-context";
import type { Question, Form } from "@shared/schema";

export default function FormDisplay() {
  const { formId, slug } = useParams();
  const [, navigate] = useLocation();
  const [showIntroPage, setShowIntroPage] = useState(true);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const { applyTheme } = useTheme();

  // Extract theme and mode from URL parameters
  const urlParams = new URLSearchParams(window.location.search);
  const themeParam = urlParams.get('theme');
  const isEmbedMode = urlParams.get('embed') === 'true';
  const mode = urlParams.get('mode'); // 'preview' or null for deployed

  // Determine if we're using a custom slug or form ID
  const isCustomSlug = !!slug;
  const identifier = slug || formId;

  const { data, isLoading } = useQuery({
    queryKey: isCustomSlug ? ["/api/forms/slug", slug] : ["/api/forms", formId],
    enabled: !!identifier,
  });

  const submitMutation = useMutation({
    mutationFn: async (formAnswers: Record<string, string | string[]>) => {
      const response = await apiRequest("POST", "/api/submit", {
        formId: data?.form?.id || formId,
        answers: formAnswers
      });
      return response.json();
    },
    onSuccess: () => {
      if (isEmbedMode) {
        // Send message to parent window for embed
        window.parent.postMessage({
          type: 'formflow-submitted',
          formId: data?.form?.id || formId,
          success: true
        }, '*');
        
        // Show success message in embed
        setShowIntroPage(false);
        setCurrentQuestionIndex(-1); // Special state for success
      } else {
        navigate("/thank-you");
      }
    },
    onError: (error: any) => {
      setError(error.message || "Failed to submit form. Please try again.");
    }
  });

  const form: Form | undefined = data?.form;
  const questions: Question[] = data?.questions || [];
  const currentQuestion = questions[currentQuestionIndex];
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100;

  // Check if introduction page should be shown
  const shouldShowIntroPage = form?.introPage?.enabled && showIntroPage;

  // Apply theme with priority: URL parameter > form stored theme
  useEffect(() => {
    if (themeParam) {
      // Apply theme from URL parameter (highest priority for shared links)
      applyTheme(themeParam);
    } else if (form?.theme) {
      // Fallback to stored form theme
      applyTheme(form.theme);
    }
  }, [themeParam, form?.theme, applyTheme]);

  // Send height updates for embed mode
  useEffect(() => {
    if (isEmbedMode && typeof window !== 'undefined') {
      const sendHeightUpdate = () => {
        const height = Math.max(
          document.documentElement.scrollHeight,
          document.body.scrollHeight,
          600 // minimum height
        );
        
        window.parent.postMessage({
          type: 'formflow-resize',
          formId,
          height
        }, '*');
      };
      
      // Send initial height
      setTimeout(sendHeightUpdate, 100);
      
      // Send height updates on window resize
      window.addEventListener('resize', sendHeightUpdate);
      
      return () => {
        window.removeEventListener('resize', sendHeightUpdate);
      };
    }
  }, [isEmbedMode, formId, currentQuestionIndex]);

  const handleAnswerChange = (fieldName: string, value: string | string[]) => {
    setAnswers(prev => ({
      ...prev,
      [fieldName]: value
    }));
  };

  const handleNext = () => {
    if (currentQuestion?.required && !answers[currentQuestion.fieldName]) {
      setError("This question is required. Please provide an answer before continuing.");
      return;
    }

    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    } else {
      // Submit form
      submitMutation.mutate(answers);
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const handleGoBack = () => {
    if (isEmbedMode) {
      return; // No back navigation in embed mode
    }
    const currentTheme = themeParam || form?.theme || 'indigo';
    navigate(`/customize/${formId}?theme=${currentTheme}`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-600">Loading form...</p>
        </div>
      </div>
    );
  }

  if (!form || questions.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50">
        <div className="text-center">
          <p className="text-gray-600 mb-4">Form not found or has no questions</p>
          <Button onClick={() => navigate("/")}>Go Home</Button>
        </div>
      </div>
    );
  }

  // Introduction page component
  if (shouldShowIntroPage) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 w-full text-center">
          <div className="bg-white rounded-2xl shadow-xl p-8 md:p-12 border border-gray-100">
            <div className="mb-8">
              <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
                {form.introPage?.title || form.title}
              </h1>
              {(form.introPage?.description || form.description) && (
                <p className="text-lg text-gray-600 leading-relaxed max-w-xl mx-auto">
                  {form.introPage?.description || form.description}
                </p>
              )}
            </div>
            
            <div className="space-y-4">
              <Button
                onClick={() => setShowIntroPage(false)}
                className="w-full md:w-auto px-8 py-3 text-lg bg-primary hover:bg-primary-dark transition-colors"
              >
                {form.introPage?.buttonText || "Start Form"}
              </Button>
              
              <div className="text-sm text-gray-500">
                {questions.length} {questions.length === 1 ? 'question' : 'questions'} • Takes about {Math.ceil(questions.length * 0.5)} min{questions.length > 2 ? 's' : ''}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Success state for embed mode
  if (currentQuestionIndex === -1 && isEmbedMode) {
    return (
      <section className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 w-full text-center">
          <div className="bg-white rounded-2xl shadow-xl p-8 md:p-12 border border-gray-100">
            <div className="mb-8">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
                Thank You!
              </h1>
              <p className="text-lg text-gray-600 leading-relaxed max-w-xl mx-auto">
                Your response has been submitted successfully. We appreciate you taking the time to complete this form.
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className={`min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 ${isEmbedMode ? '' : 'pt-16'}`}>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          
          {/* Progress Header */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              {!isEmbedMode && (
                <button 
                  onClick={handleGoBack}
                  className="text-gray-500 hover:text-gray-700 transition-colors"
                >
                  ← Back
                </button>
              )}
              {isEmbedMode && <div className="w-8"></div>}
              <span className="text-sm text-gray-600">
                Question {currentQuestionIndex + 1} of {questions.length}
              </span>
              <div className="w-8"></div> {/* Spacer for alignment */}
            </div>
            <Progress value={progress} className="h-2" />
          </div>

          {/* Question */}
          <div className="transform transition-all duration-500 ease-out">
            <FormQuestion
              question={currentQuestion}
              value={answers[currentQuestion.fieldName] || (currentQuestion.type === 'checkboxes' ? [] : '')}
              onChange={(value) => handleAnswerChange(currentQuestion.fieldName, value)}
              onNext={handleNext}
              onPrevious={handlePrevious}
              canGoBack={currentQuestionIndex > 0}
              isLastQuestion={currentQuestionIndex === questions.length - 1}
            />
          </div>

          {/* Navigation Buttons - Desktop Only */}
          <div className="flex justify-center gap-4 mt-8 hidden md:flex">
            <button
              onClick={handlePrevious}
              disabled={currentQuestionIndex === 0}
              className="flex items-center gap-2 px-4 py-2 text-sm text-gray-600 hover:text-gray-800 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Go Back
            </button>
            <button
              onClick={handleNext}
              className="flex items-center gap-2 px-4 py-2 text-sm text-primary hover:text-primary-dark transition-colors font-medium"
            >
              {currentQuestionIndex === questions.length - 1 ? 'Submit' : 'Continue'}
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </section>

      <LoadingOverlay
        isOpen={submitMutation.isPending}
        title="Submitting Response..."
        message="We're sending your response to the Google Form."
      />

      <ErrorModal
        isOpen={!!error}
        title="Error"
        message={error || ""}
        onClose={() => setError(null)}
      />
    </>
  );
}
