import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { LoadingOverlay } from "@/components/loading-overlay";
import { ErrorModal } from "@/components/error-modal";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { HomeSEO } from "@/components/seo-head";
import { analytics } from "@/lib/analytics";

export default function Home() {
  const [, navigate] = useLocation();
  const [formUrl, setFormUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loginRequiredError, setLoginRequiredError] = useState<{ message: string; instructions: string[] } | null>(null);

  const handleGetStarted = () => navigate("/signup");
  const handleViewDemo = () => navigate("/how-it-works");

  const parseFormMutation = useMutation({
    mutationFn: async (url: string) => {
      const response = await apiRequest("POST", "/api/parse", { url, clearCache: true });
      return response.json();
    },
    onSuccess: (data) => {
      analytics.trackFormParsed(true);
      navigate(`/customize/${data.data.id}`);
    },
    onError: (error: any) => {
      // Clear previous errors
      setError(null);
      setLoginRequiredError(null);

      // Handle login-required error specifically
      if (error.response && error.response.status === 403) {
        try {
          const errorData = typeof error.response.data === 'string'
            ? JSON.parse(error.response.data)
            : error.response.data;

          if (errorData.type === 'LOGIN_REQUIRED' || errorData.type === 'AUTHENTICATION_REQUIRED') {
            setLoginRequiredError({
              message: errorData.message,
              instructions: errorData.instructions || []
            });
            return;
          }
        } catch (e) {
          // Fall through to generic error handling
        }
      }

      // Log technical details for debugging
      console.error('Form parse error:', error);

      // Map error messages to user-friendly copy
      const rawMessage = error.message || '';
      let userMessage: string;

      if (rawMessage.includes('DNS') || rawMessage.includes('1016') || rawMessage.includes('Upstream')) {
        userMessage = "We couldn't reach Google Forms right now. Please try pasting the full Google Forms URL instead of a shortened link.";
      } else if (rawMessage.includes('not found') || rawMessage.includes('404')) {
        userMessage = "We couldn't find that form. Please check the URL is correct and the form is still available.";
      } else if (rawMessage.includes('rate') || rawMessage.includes('429')) {
        userMessage = "Too many requests — please wait a moment and try again.";
      } else if (rawMessage.includes('sign-in') || rawMessage.includes('login') || rawMessage.includes('access')) {
        userMessage = "This form requires sign-in. Please make it public in Google Forms settings and try again.";
      } else if (rawMessage.includes('schema') || rawMessage.includes('mismatch')) {
        userMessage = "We had trouble reading this form's structure. Please try again — if the issue persists, the form may use an unsupported format.";
      } else if (rawMessage.includes('Invalid') || rawMessage.includes('URL')) {
        userMessage = rawMessage;
      } else {
        userMessage = "Something went wrong while loading your form. Please check the URL and try again.";
      }

      analytics.trackFormParsed(false, rawMessage);
      setError(userMessage);
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formUrl.trim()) {
      setError("Please enter a Google Form URL");
      return;
    }

    if (!formUrl.includes("docs.google.com/forms") && !formUrl.includes("forms.gle")) {
      setError("Please provide a valid Google Forms URL (docs.google.com/forms or forms.gle)");
      return;
    }

    parseFormMutation.mutate(formUrl);
  };

  return (
    <>
      <HomeSEO />
      {/* Navigation */}
      <nav className="fixed top-0 w-full bg-white/80 backdrop-blur-sm border-b border-gray-200 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div
              className="flex items-center space-x-2 cursor-pointer"
              onClick={() => navigate("/")}
              data-testid="logo-home"
            >
              <div className="w-8 h-8 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-lg flex items-center justify-center">
                <span className="text-white text-lg font-bold">F</span>
              </div>
              <span className="text-xl font-bold text-gray-900">Formskin</span>
            </div>
            <div className="hidden md:flex items-center space-x-8">
              <a href="/features" className="text-gray-600 hover:text-primary transition-colors font-medium">Features</a>
              <a href="/how-it-works" className="text-gray-600 hover:text-primary transition-colors font-medium">How It Works</a>
              <a href="/privacy" className="text-gray-600 hover:text-primary transition-colors font-medium">Pricing</a>
              <Button onClick={() => navigate("/login")} variant="ghost" className="text-gray-600">Sign In</Button>
              <Button onClick={() => navigate("/signup")} className="bg-primary hover:bg-primary-hover">Get Started</Button>
            </div>
            <div className="md:hidden flex items-center space-x-2">
              <Button onClick={() => navigate("/login")} variant="ghost" size="sm">Sign In</Button>
              <Button onClick={() => navigate("/signup")} size="sm">Start</Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <section className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 pt-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="mb-12">
            <div className="mb-4 inline-block">
              <span className="px-4 py-2 bg-indigo-100 text-indigo-700 rounded-full text-sm font-semibold">Free • No Credit Card Required</span>
            </div>
            <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6">
              Convert boring Google Forms into{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">
                engaging experiences
              </span>
            </h1>
            <p className="text-xl md:text-2xl text-gray-600 mb-8 max-w-3xl mx-auto leading-relaxed">
              Increase form completion rates by up to 86% with beautiful, one-question-per-screen forms. Built for Google Forms. No coding required.
            </p>
          </div>

          <div className="max-w-2xl mx-auto">
            <Card className="shadow-xl border border-gray-200">
              <CardContent className="p-8 md:p-12">
                <form onSubmit={handleSubmit}>
                  <div className="mb-6">
                    <label className="block text-left text-lg font-semibold text-gray-900 mb-3">
                      Paste your Google Form link
                    </label>
                    <Input
                      type="url"
                      placeholder="https://docs.google.com/forms/d/..."
                      value={formUrl}
                      onChange={(e) => setFormUrl(e.target.value)}
                      className="text-lg py-6 px-6"
                      data-testid="input-form-url"
                    />
                    <p className="text-xs text-gray-500 mt-2">Works with public Google Forms and forms.gle links</p>
                  </div>

                  <Button
                    type="submit"
                    className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-lg py-6 shadow-lg transform hover:scale-[1.02] transition-all duration-200"
                    disabled={parseFormMutation.isPending}
                    data-testid="button-transform-form"
                  >
                    {parseFormMutation.isPending ? "Analyzing..." : "Transform Form"}
                  </Button>
                </form>

                <div className="mt-6 pt-6 border-t border-gray-200">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-900 font-semibold">Secure</p>
                      <p className="text-gray-500">Responses to your Google Sheet</p>
                    </div>
                    <div>
                      <p className="text-gray-900 font-semibold">Fast Setup</p>
                      <p className="text-gray-500">Less than 1 minute</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="mt-20">
            <p className="text-sm text-gray-600 font-semibold mb-8">Trusted by marketing teams, researchers, and educators</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-2xl mx-auto">
              <div className="text-center">
                <div className="text-3xl font-bold text-indigo-600">86%</div>
                <p className="text-sm text-gray-600 mt-1">Higher completion rate</p>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-indigo-600">2M+</div>
                <p className="text-sm text-gray-600 mt-1">Forms created</p>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-indigo-600">5s</div>
                <p className="text-sm text-gray-600 mt-1">Setup time</p>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-indigo-600">100%</div>
                <p className="text-sm text-gray-600 mt-1">Free forever</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 bg-gray-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-20">
            <h2 className="text-4xl font-bold text-gray-900 mb-6">
              Why Teams Love Formskin
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Designed for modern teams who want professional forms without the headaches of building custom solutions.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-10">
            <div className="bg-white p-10 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow hover:border-indigo-200">
              <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">60 Second Setup</h3>
              <p className="text-gray-600">
                Paste your Google Form URL, choose a theme, and share. No integrations, no code, no hassle.
              </p>
            </div>

            <div className="bg-white p-10 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow hover:border-indigo-200">
              <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Mobile First Design</h3>
              <p className="text-gray-600">
                Fully optimized for mobile. 60% of form submissions happen on phones - we've perfected it.
              </p>
            </div>

            <div className="bg-white p-10 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow hover:border-indigo-200">
              <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Zero Setup Friction</h3>
              <p className="text-gray-600">
                No API keys to manage. No authentication required. Just paste your form URL and go.
              </p>
            </div>

            <div className="bg-white p-10 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow hover:border-indigo-200">
              <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m7.268-4.268a10 10 0 11-14.536 0M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Secure by Design</h3>
              <p className="text-gray-600">
                All responses flow directly to your Google Sheet. Your data never touches our servers.
              </p>
            </div>

            <div className="bg-white p-10 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow hover:border-indigo-200">
              <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h14a2 2 0 002-2v-5a2 2 0 00-2-2h-.5" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Beautiful Themes</h3>
              <p className="text-gray-600">
                6 hand-crafted color themes. Match your brand or stand out with our professional designs.
              </p>
            </div>

            <div className="bg-white p-10 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow hover:border-indigo-200">
              <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Proven Results</h3>
              <p className="text-gray-600">
                86% increase in completion rates vs standard Google Forms. Thousands of successful deployments.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-24 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-gray-900 mb-6">
              How It Works
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Transform your Google Forms in three simple steps. No technical knowledge required.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-12 lg:gap-16">
            <div className="text-center">
              <div className="relative mb-10">
                <div className="w-20 h-20 bg-primary rounded-full flex items-center justify-center mx-auto mb-6 text-white text-2xl font-bold">
                  1
                </div>
                <div className="absolute top-10 left-1/2 w-full h-0.5 bg-gray-200 transform -translate-y-1/2 hidden md:block md:left-full md:w-12 lg:w-24"></div>
              </div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-6">Paste Your Form URL</h3>
              <p className="text-gray-600 text-lg">
                Copy the shareable link from your Google Form and paste it into Formskin. We'll automatically detect all your questions and options.
              </p>
            </div>

            <div className="text-center">
              <div className="relative mb-8">
                <div className="w-20 h-20 bg-primary rounded-full flex items-center justify-center mx-auto mb-4 text-white text-2xl font-bold">
                  2
                </div>
                <div className="absolute top-10 left-1/2 w-full h-0.5 bg-gray-200 transform -translate-y-1/2 hidden md:block md:left-full md:w-12 lg:w-24"></div>
              </div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-4">Customize Your Theme</h3>
              <p className="text-gray-600 text-lg">
                Choose from beautiful color themes to match your brand. Preview your form and make adjustments until it's perfect.
              </p>
            </div>

            <div className="text-center">
              <div className="relative mb-8">
                <div className="w-20 h-20 bg-primary rounded-full flex items-center justify-center mx-auto mb-4 text-white text-2xl font-bold">
                  3
                </div>
              </div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-4">Share & Collect Responses</h3>
              <p className="text-gray-600 text-lg">
                Share your beautiful Formskin link with users. All responses are automatically saved to your Google Sheet in real-time.
              </p>
            </div>
          </div>

          <div className="mt-16 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl p-8 lg:p-16">
            <div className="text-center text-white">
              <h3 className="text-3xl lg:text-4xl font-bold mb-4">
                Ready to 10x Your Form Completion Rates?
              </h3>
              <p className="text-lg text-indigo-100 mb-8 max-w-2xl mx-auto">
                Join 2M+ forms already transforming how teams collect data. Start free—no credit card needed.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button
                  onClick={handleGetStarted}
                  className="bg-white text-indigo-600 hover:bg-gray-100 px-8 py-4 font-semibold text-lg"
                  data-testid="button-get-started-hero"
                >
                  Get Started Free
                </Button>
                <Button
                  onClick={handleViewDemo}
                  className="border-2 border-white text-white hover:bg-white/10 px-8 py-4 font-semibold text-lg"
                  variant="outline"
                  data-testid="button-view-demo-hero"
                >
                  See How It Works
                </Button>
              </div>
              <p className="text-indigo-100 text-sm mt-6">No credit card • Free forever plan • 5 minute setup</p>
            </div>
          </div>
        </div>
      </section>

      <LoadingOverlay
        isOpen={parseFormMutation.isPending}
        title="Analyzing Form..."
        message="We're parsing your Google Form and extracting all questions and options."
      />

      <ErrorModal
        isOpen={!!error}
        title="Couldn't Load Form"
        message={error || ""}
        onClose={() => setError(null)}
      />

      {/* Login Required Error Modal */}
      {loginRequiredError && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Sign-in Required</h3>
              <p className="text-gray-600 text-sm mb-6">{loginRequiredError.message}</p>
            </div>

            <div className="mb-6">
              <h4 className="font-medium text-gray-900 mb-3">How to fix this:</h4>
              <ol className="text-sm text-gray-600 space-y-2">
                {loginRequiredError.instructions.map((instruction, index) => (
                  <li key={index} className="flex items-start">
                    <span className="bg-primary text-white rounded-full w-5 h-5 flex items-center justify-center text-xs font-medium mr-3 mt-0.5 flex-shrink-0">
                      {index + 1}
                    </span>
                    <span>{instruction}</span>
                  </li>
                ))}
              </ol>
            </div>

            <Button
              onClick={() => setLoginRequiredError(null)}
              className="w-full"
            >
              Got it
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
