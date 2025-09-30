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
  const [loginRequiredError, setLoginRequiredError] = useState<{message: string; instructions: string[]} | null>(null);

  const parseFormMutation = useMutation({
    mutationFn: async (url: string) => {
      const response = await apiRequest("POST", "/api/parse", { url });
      return response.json();
    },
    onSuccess: (data) => {
      analytics.trackFormParsed(true);
      navigate(`/customize/${data.form.id}`);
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
      
      analytics.trackFormParsed(false, error.message);
      setError(error.message || "Failed to parse form. Please check the URL and try again.");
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
            <div className="flex items-center space-x-2">
              <div className="text-primary text-xl">✨</div>
              <span className="text-xl font-bold text-gray-900">FormFlow</span>
            </div>
            <div className="hidden md:flex items-center space-x-6">
              <a href="#" className="text-gray-600 hover:text-primary transition-colors">Features</a>
              <a href="#" className="text-gray-600 hover:text-primary transition-colors">Examples</a>
              <a href="#" className="text-gray-600 hover:text-primary transition-colors">Help</a>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <section className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 pt-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="mb-12">
            <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6">
              Transform Google Forms into{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">
                beautiful experiences
              </span>
            </h1>
            <p className="text-xl md:text-2xl text-gray-600 mb-8 max-w-3xl mx-auto leading-relaxed">
              Turn your plain Google Form into a stunning survey in seconds. Paste any Google Form link and instantly create a Typeform-style experience with one question per screen and smooth transitions.
            </p>
          </div>

          <div className="max-w-2xl mx-auto">
            <Card className="shadow-xl border border-gray-200">
              <CardContent className="p-8 md:p-12">
                <form onSubmit={handleSubmit}>
                  <div className="mb-6">
                    <label className="block text-left text-lg font-semibold text-gray-900 mb-3">
                      🔗 Paste your Google Form link
                    </label>
                    <Input
                      type="url"
                      placeholder="https://docs.google.com/forms/d/..."
                      value={formUrl}
                      onChange={(e) => setFormUrl(e.target.value)}
                      className="text-lg py-6 px-6"
                    />
                  </div>
                  
                  <Button 
                    type="submit"
                    className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-lg py-6 shadow-lg transform hover:scale-[1.02] transition-all duration-200"
                    disabled={parseFormMutation.isPending}
                  >
                    ✨ Transform Form
                  </Button>
                </form>

                <div className="mt-6 text-sm text-gray-500">
                  🛡️ Your form data stays secure - responses go directly to your Google Sheet
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="mt-16">
            <p className="text-sm text-gray-500 mb-6">Trusted by thousands of users worldwide</p>
            <div className="flex justify-center items-center space-x-8 opacity-60">
              <div className="text-2xl">📊</div>
              <div className="text-2xl">👥</div>
              <div className="text-2xl">📈</div>
              <div className="text-2xl">📱</div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 bg-gray-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-20">
            <h2 className="text-4xl font-bold text-gray-900 mb-6">
              Why Choose FormFlow?
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Transform your boring Google Forms into engaging, modern experiences that users love to complete.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-10">
            <div className="bg-white p-10 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Lightning Fast Setup</h3>
              <p className="text-gray-600">
                Simply paste your Google Form link and customize your theme. Your beautiful form is ready in seconds.
              </p>
            </div>

            <div className="bg-white p-10 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Mobile Optimized</h3>
              <p className="text-gray-600">
                Beautiful, responsive design that works perfectly on all devices. Your forms look great everywhere.
              </p>
            </div>

            <div className="bg-white p-10 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">User-Friendly</h3>
              <p className="text-gray-600">
                One question at a time with smooth transitions keeps users engaged and reduces form abandonment.
              </p>
            </div>

            <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zM21 5a2 2 0 00-2-2h-4a2 2 0 00-2 2v12a4 4 0 004 4h4a2 2 0 002-2V5z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Brand Customization</h3>
              <p className="text-gray-600">
                Choose from multiple color themes to match your brand. Create a cohesive experience for your users.
              </p>
            </div>

            <div className="bg-white p-10 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Seamless Integration</h3>
              <p className="text-gray-600">
                Responses go directly to your Google Sheet. No data migration needed - everything works with your existing workflow.
              </p>
            </div>

            <div className="bg-white p-10 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-6">
                <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Higher Completion Rates</h3>
              <p className="text-gray-600">
                Studies show that single-question forms have 86% higher completion rates than traditional multi-question pages.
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
                Copy the shareable link from your Google Form and paste it into FormFlow. We'll automatically detect all your questions and options.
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
                Share your beautiful FormFlow link with users. All responses are automatically saved to your Google Sheet in real-time.
              </p>
            </div>
          </div>

          <div className="mt-16 bg-gray-50 rounded-2xl p-8 lg:p-12">
            <div className="grid lg:grid-cols-2 gap-8 items-center">
              <div>
                <h3 className="text-3xl font-bold text-gray-900 mb-6">
                  Ready to Transform Your Forms?
                </h3>
                <p className="text-lg text-gray-600 mb-8">
                  Join thousands of users who have improved their form completion rates with FormFlow. 
                  Start creating beautiful, engaging forms in minutes.
                </p>
                <div className="flex flex-col sm:flex-row gap-4">
                  <button className="bg-primary text-white px-8 py-4 rounded-lg font-semibold hover:bg-primary-dark transition-colors">
                    Get Started Free
                  </button>
                  <button className="border-2 border-gray-300 text-gray-700 px-8 py-4 rounded-lg font-semibold hover:border-gray-400 transition-colors">
                    View Demo
                  </button>
                </div>
              </div>
              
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
        title="Invalid Form URL"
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
