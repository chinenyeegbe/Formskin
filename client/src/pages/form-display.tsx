import { useParams, useLocation } from "wouter";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { FormQuestion } from "@/components/form-question";
import { LoadingOverlay } from "@/components/loading-overlay";
import { ErrorModal } from "@/components/error-modal";
import { FyllBranding } from "@/components/fyll-branding";
import { SignupNudgeModal } from "@/components/signup-nudge-modal";
import { FallbackModal } from "@/components/fallback-modal";
import { apiRequest } from "@/lib/queryClient";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { analytics } from "@/lib/analytics";
import { Clock, AlertCircle } from "lucide-react";
import type { Question, Form, FormSection } from "@shared/schema";

export default function FormDisplay() {
  const { formId } = useParams();
  const [, navigate] = useLocation();
  const [showIntroPage, setShowIntroPage] = useState(true);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [skippedSectionIds, setSkippedSectionIds] = useState<string[]>([]);
  const [skippedFieldNames, setSkippedFieldNames] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const [showSignupModal, setShowSignupModal] = useState(false);
  const [signupModalContext, setSignupModalContext] = useState<"afterCreation" | "beforeExpiry" | "expired">("afterCreation");
  const [hasSeenSignupPrompt, setHasSeenSignupPrompt] = useState(false);
  const { applyTheme } = useTheme();
  const { user } = useAuth();

  const urlParams = new URLSearchParams(window.location.search);
  const isEmbedMode = urlParams.get('embed') === 'true';

  const { data, isLoading, error: queryError } = useQuery<{ success: boolean; data: { form: Form; questions: Question[] } }>({
    queryKey: ["/api/forms", formId],
    enabled: !!formId,
  });

  const submitMutation = useMutation({
    mutationFn: async (payload: { answers: Record<string, string | string[]>; skippedSectionIds?: string[]; skippedFieldNames?: string[] }) => {
      const response = await apiRequest("POST", "/api/submit", {
        formId,
        answers: payload.answers,
        skippedSectionIds: payload.skippedSectionIds,
        skippedFieldNames: payload.skippedFieldNames
      });
      return response.json();
    },
    onSuccess: () => {
      const resolvedFormId = form?.id || formId;
      if (resolvedFormId) {
        analytics.trackFormSubmitted(resolvedFormId);
      }
      if (isEmbedMode) {
        // Send message to parent window for embed
        window.parent.postMessage({
          type: 'formflow-submitted',
          formId,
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
      const errorMessage = error.message || "Failed to submit form. Please try again.";
      console.error("Form submission error:", error);

      const missingMatch = errorMessage.match(/Missing required fields:\s*([^"}]+)/);
      if (missingMatch && (skippedSectionIds.length > 0 || skippedFieldNames.length > 0)) {
        const missingFields = missingMatch[1].split(',').map((field: string) => field.trim()).filter(Boolean);
        if (missingFields.length > 0) {
          const availableQuestions = data?.data?.questions || [];
          const questionByField = new Map<string, Question>();
          for (const q of availableQuestions) {
            const fieldName = q.field_name || q.fieldName;
            if (fieldName) {
              questionByField.set(fieldName, q);
            }
          }
          const skippedMissingFields = missingFields.filter((field: string) => {
            if (skippedFieldNames.includes(field)) return true;
            const q = questionByField.get(field);
            const sectionId = q?.section_id || q?.sectionId;
            return sectionId ? skippedSectionIds.includes(sectionId) : false;
          });
          if (skippedMissingFields.length > 0) {
            console.warn("Submission blocked by skipped section requirements", {
              formId,
              skippedSectionIds,
              skippedFieldNames,
              missingFields,
              skippedMissingFields
            });
          }
        }
      }


      // Check for fallback requirement
      if (error.code === 'FALLBACK_REQUIRED' && error.googleFormUrl) {
        setFallbackUrl(error.googleFormUrl);
        return;
      }

      // Provide user-friendly error messages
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

  const form: Form | undefined = data?.data?.form;
  const questions: Question[] = data?.data?.questions || [];
  const sections: FormSection[] = form?.sections || [];

  // Helper function to get normalized section ID from a section object (handles all casing variants)
  const getSectionId = (section: FormSection | any): string => {
    return section.id || section.section_id || section.sectionId || '';
  };

  const mergeSectionIds = (baseIds: string[], extraIds: string[]) => {
    return Array.from(new Set([...baseIds, ...extraIds]));
  };

  const mergeFieldNames = (baseNames: string[], extraNames: string[]) => {
    return Array.from(new Set([...baseNames, ...extraNames]));
  };

  // Helper function to normalize section ID comparisons (handles both snake_case and camelCase)
  const questionBelongsToSection = (question: Question, section: FormSection | any): boolean => {
    const questionSectionId = question.section_id || question.sectionId;
    const sectionId = getSectionId(section);
    return questionSectionId === sectionId;
  };

  // Section-based navigation logic with fallback for mismatched section IDs
  const hasMultipleSections = sections.length > 1;
  const currentSection = hasMultipleSections ? sections[currentSectionIndex] : null;

  let sectionQuestions: Question[];
  if (hasMultipleSections && currentSection) {
    // Try to get questions for the current section
    sectionQuestions = questions.filter(q => questionBelongsToSection(q, currentSection));

    // Fallback: if no questions found for current section, find the correct section
    if (sectionQuestions.length === 0) {
      // Find the first section that actually has questions
      const sectionsWithQuestions = sections.filter(section =>
        questions.some(q => questionBelongsToSection(q, section))
      );

      if (sectionsWithQuestions.length > 0) {
        // Update the current section index to match the section that has questions
        const correctedSectionIndex = sections.findIndex(s => getSectionId(s) === getSectionId(sectionsWithQuestions[0]));
        if (correctedSectionIndex !== -1 && correctedSectionIndex !== currentSectionIndex) {
          setCurrentSectionIndex(correctedSectionIndex);
          // Use questions from the corrected section
          sectionQuestions = questions.filter(q => questionBelongsToSection(q, sectionsWithQuestions[0]));
        }
      } else {
        // Ultimate fallback: just use all questions if section logic completely fails
        sectionQuestions = questions;
      }
    }
  } else {
    sectionQuestions = questions;
  }

  const currentQuestion = sectionQuestions[currentQuestionIndex];

  // Progress calculation based on sections or total questions
  let progress: number;
  if (hasMultipleSections && currentSection) {
    // Progress within current section
    const sectionProgress = ((currentQuestionIndex + 1) / sectionQuestions.length) * 100;
    // Overall progress across all sections
    const sectionsCompleted = currentSectionIndex;
    const totalSections = sections.length;
    const overallProgress = ((sectionsCompleted + (currentQuestionIndex + 1) / sectionQuestions.length) / totalSections) * 100;
    progress = overallProgress;
  } else {
    progress = ((currentQuestionIndex + 1) / questions.length) * 100;
  }

  // Check if introduction page should be shown - show by default
  const shouldShowIntroPage = showIntroPage;

  // Apply stored theme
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

  useEffect(() => {
    if (hasMultipleSections && currentSection) {
      const sectionId = getSectionId(currentSection);
      if (sectionId) {
        setSkippedSectionIds(prev => prev.filter(id => id !== sectionId));
      }
      const activeSectionFields = questions
        .filter(q => questionBelongsToSection(q, currentSection))
        .map(q => q.field_name || q.fieldName)
        .filter((name): name is string => !!name);
      if (activeSectionFields.length > 0) {
        setSkippedFieldNames(prev => prev.filter(name => !activeSectionFields.includes(name)));
      }
    }
  }, [hasMultipleSections, currentSectionIndex, currentSection]);

  // Handle signup nudging for guest forms
  useEffect(() => {
    if (!form || user || hasSeenSignupPrompt) return;

    // Check if anonymous form
    if (form.is_anonymous) {
      const expiresAt = form.expires_at ? new Date(form.expires_at) : null;
      const now = new Date();

      if (expiresAt) {
        const timeUntilExpiry = expiresAt.getTime() - now.getTime();
        const hoursLeft = timeUntilExpiry / (1000 * 60 * 60);

        // Touchpoint 4: Form has expired
        if (timeUntilExpiry <= 0) {
          setSignupModalContext("expired");
          setShowSignupModal(true);
          setHasSeenSignupPrompt(true);
          return;
        }

        // Touchpoint 2: Form expiring soon (less than 2 hours)
        if (hoursLeft < 2) {
          setSignupModalContext("beforeExpiry");
          setShowSignupModal(true);
          setHasSeenSignupPrompt(true);
          return;
        }
      }

      // Touchpoint 1: Show after intro page shown (first view)
      if (showIntroPage) {
        // Mark that we should show after intro
        setHasSeenSignupPrompt(true);
      }
    }
  }, [form, user, hasSeenSignupPrompt, showIntroPage]);

  // Show Touchpoint 1 modal after intro page dismissed
  useEffect(() => {
    if (!showIntroPage && form?.is_anonymous && !user && !showSignupModal && hasSeenSignupPrompt) {
      setSignupModalContext("afterCreation");
      setShowSignupModal(true);
    }
  }, [showIntroPage, form?.is_anonymous, user, showSignupModal, hasSeenSignupPrompt]);

  // Calculate time until expiry
  const getTimeUntilExpiry = () => {
    if (!form?.expires_at) return null;
    const expiresAt = new Date(form.expires_at);
    const now = new Date();
    const diff = expiresAt.getTime() - now.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m`;
    return "Expiring now";
  };

  const timeLeft = getTimeUntilExpiry();
  const isFormExpired = form?.expires_at && new Date(form.expires_at) < new Date();
  const isFormExpiringsoon = form?.expires_at && getTimeUntilExpiry() &&
    new Date(form.expires_at).getTime() - new Date().getTime() < 2 * 60 * 60 * 1000;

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
          type: 'fyll-resize',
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

  // History stack for navigation (stores [sectionIndex, questionIndex])
  const [historyStack, setHistoryStack] = useState<Array<{ sIndex: number, qIndex: number }>>([]);

  const handleNext = () => {
    const fieldName = currentQuestion?.field_name || currentQuestion?.fieldName || currentQuestion?.id;
    if (currentQuestion?.required && !answers[fieldName]) {
      setError("This question is required. Please provide an answer before continuing.");
      return;
    }

    setError(null);

    // Push current state to history before moving
    const currentHistoryState = { sIndex: currentSectionIndex, qIndex: currentQuestionIndex };

    // Check for Logic Jumps (only for multiple choice / dropdown)
    let nextSectionId: string | undefined;

    if (currentQuestion?.options && (currentQuestion.type === 'multiple_choice' || currentQuestion.type === 'dropdown')) {
      const currentAnswer = answers[fieldName];
      // Find selected option
      const selectedOption = currentQuestion.options.find((opt: any) => opt.value === currentAnswer || opt.text === currentAnswer);

      if (selectedOption && (selectedOption as any).goToSectionId) {
        const jumpTarget = (selectedOption as any).goToSectionId;

        if (jumpTarget === 'submit') {
          const remainingQuestions = sectionQuestions.slice(currentQuestionIndex + 1);
          const remainingFieldNames = remainingQuestions
            .map(q => q.field_name || q.fieldName)
            .filter((name): name is string => !!name);
          const remainingSections = hasMultipleSections ? sections.slice(currentSectionIndex + 1) : [];
          const remainingIds = remainingSections.map(getSectionId).filter(Boolean);
          const mergedSkipped = mergeSectionIds(skippedSectionIds, remainingIds);
          const mergedSkippedFields = mergeFieldNames(skippedFieldNames, remainingFieldNames);
          setSkippedSectionIds(mergedSkipped);
          setSkippedFieldNames(mergedSkippedFields);
          submitMutation.mutate({ answers, skippedSectionIds: mergedSkipped, skippedFieldNames: mergedSkippedFields });
          return;
        } else if (jumpTarget) {
          nextSectionId = jumpTarget;
        }
      }
    }

    if (nextSectionId) {
      // Logic Jump triggered
      const targetSectionIndex = sections.findIndex(s => getSectionId(s) === nextSectionId);
      if (targetSectionIndex !== -1) {
        if (targetSectionIndex > currentSectionIndex) {
          const remainingQuestions = sectionQuestions.slice(currentQuestionIndex + 1);
          const remainingFieldNames = remainingQuestions
            .map(q => q.field_name || q.fieldName)
            .filter((name): name is string => !!name);
          const skippedIds = sections
            .slice(currentSectionIndex + 1, targetSectionIndex)
            .map(getSectionId)
            .filter(Boolean);
          if (skippedIds.length > 0) {
            setSkippedSectionIds(prev => mergeSectionIds(prev, skippedIds));
          }
          if (remainingFieldNames.length > 0) {
            setSkippedFieldNames(prev => mergeFieldNames(prev, remainingFieldNames));
          }
        }
        setHistoryStack(prev => [...prev, currentHistoryState]);
        setCurrentSectionIndex(targetSectionIndex);
        setCurrentQuestionIndex(0); // Always start at beginning of jumped section
        return;
      }
    }

    // Standard Navigation
    if (hasMultipleSections && currentSection) {
      // Section-based navigation
      if (currentQuestionIndex < sectionQuestions.length - 1) {
        // Move to next question in current section
        // Note: For simple next question, we don't necessarily need history unless we want to go back question-by-question strictly
        // Usually "Back" means "Previous Question".
        setHistoryStack(prev => [...prev, currentHistoryState]);
        setCurrentQuestionIndex(prev => prev + 1);
      } else if (currentSectionIndex < sections.length - 1) {
        // Move to next section
        setHistoryStack(prev => [...prev, currentHistoryState]);
        setCurrentSectionIndex(prev => prev + 1);
        setCurrentQuestionIndex(0);
      } else {
        // Last question in last section - submit form
        submitMutation.mutate({ answers, skippedSectionIds, skippedFieldNames });
      }
    } else {
      // Traditional single-section navigation
      if (currentQuestionIndex < questions.length - 1) {
        setHistoryStack(prev => [...prev, currentHistoryState]);
        setCurrentQuestionIndex(prev => prev + 1);
      } else {
        // Submit form
        submitMutation.mutate({ answers, skippedSectionIds, skippedFieldNames });
      }
    }
  };

  const handlePrevious = () => {
    setError(null);

    // Use history stack if available
    if (historyStack.length > 0) {
      const prevState = historyStack[historyStack.length - 1];
      setHistoryStack(prev => prev.slice(0, -1)); // Pop

      setCurrentSectionIndex(prevState.sIndex);
      setCurrentQuestionIndex(prevState.qIndex);
      return;
    }

    // Fallback to standard logic if history empty (should imply at start)
    if (hasMultipleSections && currentSection) {
      // Section-based navigation
      if (currentQuestionIndex > 0) {
        // Move to previous question in current section
        setCurrentQuestionIndex(prev => prev - 1);
      } else if (currentSectionIndex > 0) {
        // Move to previous section (last question of previous section)
        setCurrentSectionIndex(prev => prev - 1);
        const previousSection = sections[currentSectionIndex - 1];
        const previousSectionQuestions = questions.filter(q => questionBelongsToSection(q, previousSection));
        setCurrentQuestionIndex(previousSectionQuestions.length - 1);
      }
    } else {
      // Traditional single-section navigation
      if (currentQuestionIndex > 0) {
        setCurrentQuestionIndex(prev => prev - 1);
      }
    }
  };

  const handleGoBack = () => {
    if (isEmbedMode) {
      return; // No back navigation in embed mode
    }
    navigate(`/customize/${formId}`);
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

  // Handle form expired error
  if (isFormExpired && signupModalContext === "expired") {
    return (
      <>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50">
          <div className="text-center">
            <p className="text-gray-600 mb-4">This form link has expired.</p>
            <Button onClick={() => navigate("/")}>Go Home</Button>
          </div>
        </div>
        <SignupNudgeModal
          isOpen={showSignupModal}
          onClose={() => setShowSignupModal(false)}
          context="expired"
        />
      </>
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
                <p className="text-lg text-gray-600 leading-relaxed max-w-xl mx-auto whitespace-pre-wrap" data-testid="text-form-description">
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
        <FyllBranding />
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
        <FyllBranding />
      </section>
    );
  }

  return (
    <>
      <section className={`min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 ${isEmbedMode ? '' : 'pt-16'}`}>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 w-full">

          {/* Touchpoint 2: Banner for expiring forms */}
          {form?.is_anonymous && !user && isFormExpiringsoon && !isFormExpired && (
            <div className="mb-6 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
              <Clock className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-amber-900">Link expires in {timeLeft}</p>
                <p className="text-xs text-amber-700 mt-1">Create a free account to save this form permanently</p>
              </div>
              <button
                onClick={() => {
                  setSignupModalContext("beforeExpiry");
                  setShowSignupModal(true);
                }}
                className="text-xs font-semibold text-amber-700 hover:text-amber-900 whitespace-nowrap ml-4 underline"
              >
                Sign Up
              </button>
            </div>
          )}

          {/* Progress Header */}
          <div className="mb-8">
            <div className="flex items-center justify-center mb-4">
              <span className="text-sm text-gray-600">
                {hasMultipleSections && currentSection ? (
                  <>Section {currentSectionIndex + 1} of {sections.length} • Question {currentQuestionIndex + 1} of {sectionQuestions.length}</>
                ) : (
                  <>Question {currentQuestionIndex + 1} of {questions.length}</>
                )}
              </span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>

          {/* Section Header */}
          {hasMultipleSections && currentSection && currentSection.title && currentQuestionIndex === 0 && (
            <div className="mb-8 text-center">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">{currentSection.title}</h2>
              {currentSection.description && (
                <p className="text-gray-600 max-w-2xl mx-auto">{currentSection.description}</p>
              )}
            </div>
          )}

          {/* Question */}
          <div className="transform transition-all duration-500 ease-out">
            {currentQuestion ? (
              <FormQuestion
                key={currentQuestion.id}
                question={currentQuestion}
                value={answers[currentQuestion.field_name || currentQuestion.fieldName || currentQuestion.id] || (currentQuestion.type === 'checkboxes' ? [] : '')}
                onChange={(value) => handleAnswerChange(currentQuestion.field_name || currentQuestion.fieldName || currentQuestion.id, value)}
                onNext={handleNext}
                onPrevious={handlePrevious}
                canGoBack={currentQuestionIndex > 0 || currentSectionIndex > 0}
                isLastQuestion={hasMultipleSections ? (currentSectionIndex === sections.length - 1 && currentQuestionIndex === sectionQuestions.length - 1) : currentQuestionIndex === questions.length - 1}
              />
            ) : (
              <div className="bg-white rounded-2xl shadow-xl p-8 md:p-12 border border-gray-100 text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mx-auto mb-4"></div>
                <p className="text-gray-600">Loading question...</p>
              </div>
            )}
          </div>

          {/* Navigation buttons removed for cleaner shared form experience */}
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

      <FallbackModal
        isOpen={!!fallbackUrl}
        googleFormUrl={fallbackUrl || ""}
        onClose={() => setFallbackUrl(null)}
      />

      {/* Touchpoint 1 & 2 & 4: Signup Nudge Modal */}
      <SignupNudgeModal
        isOpen={showSignupModal}
        onClose={() => setShowSignupModal(false)}
        context={signupModalContext}
        expiresAt={form?.expires_at ? new Date(form.expires_at) : undefined}
      />

      <FyllBranding />
    </>
  );
}
