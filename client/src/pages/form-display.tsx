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
  const { formId } = useParams();
  const [, navigate] = useLocation();
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const { applyTheme } = useTheme();

  // Extract theme from URL parameters
  const urlParams = new URLSearchParams(window.location.search);
  const themeParam = urlParams.get('theme');

  const { data, isLoading } = useQuery({
    queryKey: ["/api/forms", formId],
    enabled: !!formId,
  });

  const submitMutation = useMutation({
    mutationFn: async (formAnswers: Record<string, string | string[]>) => {
      const response = await apiRequest("POST", "/api/submit", {
        formId,
        answers: formAnswers
      });
      return response.json();
    },
    onSuccess: () => {
      navigate("/thank-you");
    },
    onError: (error: any) => {
      setError(error.message || "Failed to submit form. Please try again.");
    }
  });

  const form: Form | undefined = data?.form;
  const questions: Question[] = data?.questions || [];
  const currentQuestion = questions[currentQuestionIndex];
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100;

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

  // Keyboard navigation (desktop only)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only enable on desktop (screen width > 768px)
      if (window.innerWidth <= 768) return;
      
      if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        handleNext();
      } else if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        handlePrevious();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [currentQuestionIndex, questions.length, answers]);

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

  return (
    <>
      <section className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 pt-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          
          {/* Progress Header */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <button 
                onClick={handleGoBack}
                className="text-gray-500 hover:text-gray-700 transition-colors"
              >
                ← Back
              </button>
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
