import { Link } from "wouter";
import { FeaturesSEO } from "@/components/seo-head";

export default function Features() {
  return (
    <div className="min-h-screen bg-background">
      <FeaturesSEO />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-card rounded-lg shadow-lg p-8 animate-fade-in-up">
          <div className="mb-8">
            <Link href="/" className="text-primary hover:text-primary-hover text-sm font-medium">
              ← Back to Home
            </Link>
          </div>

          <h1 className="text-4xl font-bold text-foreground mb-8">
            Features
          </h1>

          <div className="prose prose-gray dark:prose-invert max-w-none">
            <p className="text-xl text-muted-foreground mb-8">
              Discover all the powerful features that make Fyll the best way to enhance your Google Forms.
            </p>

            <section className="mb-12">
              <h2 className="text-2xl font-semibold text-foreground mb-6">
                Core Features
              </h2>
              
              <div className="grid md:grid-cols-2 gap-8">
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 p-6 rounded-lg border border-blue-200 dark:border-blue-700 hover-lift animate-fade-in-up">
                  <h3 className="text-xl font-semibold text-blue-900 dark:text-blue-100 mb-3">
                    🎯 One Question Per Screen
                  </h3>
                  <p className="text-blue-800 dark:text-blue-200">
                    Transform overwhelming forms into focused, digestible experiences. 
                    Users see one question at a time, reducing cognitive load and improving completion rates.
                  </p>
                </div>

                <div className="bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 p-6 rounded-lg border border-purple-200 dark:border-purple-700 hover-lift animate-fade-in-up anim-delay-75">
                  <h3 className="text-xl font-semibold text-purple-900 dark:text-purple-100 mb-3">
                    ✨ Smooth Animations
                  </h3>
                  <p className="text-purple-800 dark:text-purple-200">
                    Beautiful transitions between questions create an engaging flow. 
                    Micro-animations provide feedback and guide users through the experience.
                  </p>
                </div>

                <div className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 p-6 rounded-lg border border-green-200 dark:border-green-700 hover-lift animate-fade-in-up anim-delay-100">
                  <h3 className="text-xl font-semibold text-green-900 dark:text-green-100 mb-3">
                    🎨 Custom Theming
                  </h3>
                  <p className="text-green-800 dark:text-green-200">
                    Choose from beautiful pre-designed themes or create custom color schemes. 
                    Your branding is consistently applied throughout the entire form experience.
                  </p>
                </div>

                <div className="bg-gradient-to-br from-orange-50 to-red-50 dark:from-orange-900/20 dark:to-red-900/20 p-6 rounded-lg border border-orange-200 dark:border-orange-700 hover-lift animate-fade-in-up anim-delay-150">
                  <h3 className="text-xl font-semibold text-orange-900 dark:text-orange-100 mb-3">
                    📱 Mobile Responsive
                  </h3>
                  <p className="text-orange-800 dark:text-orange-200">
                    Perfect experience on all devices. Forms automatically adapt to screen sizes 
                    with touch-friendly controls and optimized layouts.
                  </p>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-semibold text-foreground mb-6">
                Question Type Support
              </h2>
              
              <div className="bg-muted/40 rounded-lg p-6 mb-6">
                <h3 className="text-lg font-semibold text-foreground mb-4">
                  Complete Google Forms Compatibility
                </h3>
                <p className="text-foreground mb-4">
                  Fyll supports all 12 Google Forms question types with intelligent parsing and beautiful rendering:
                </p>
              </div>

              <div className="grid md:grid-cols-3 gap-6">
                <div className="space-y-4">
                  <h4 className="font-semibold text-foreground">Text Inputs</h4>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <span className="text-green-500">✓</span>
                      <span className="text-foreground">Short Answer</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-green-500">✓</span>
                      <span className="text-foreground">Paragraph Text</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-semibold text-foreground">Choice Questions</h4>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <span className="text-green-500">✓</span>
                      <span className="text-foreground">Multiple Choice</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-green-500">✓</span>
                      <span className="text-foreground">Checkboxes</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-green-500">✓</span>
                      <span className="text-foreground">Dropdown</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-semibold text-foreground">Interactive</h4>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <span className="text-green-500">✓</span>
                      <span className="text-foreground">Linear Scale</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-green-500">✓</span>
                      <span className="text-foreground">Star Rating</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-green-500">✓</span>
                      <span className="text-foreground">File Upload</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-semibold text-foreground">Date & Time</h4>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <span className="text-green-500">✓</span>
                      <span className="text-foreground">Date Picker</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-green-500">✓</span>
                      <span className="text-foreground">Time Input</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-semibold text-foreground">Advanced</h4>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <span className="text-blue-500">~</span>
                      <span className="text-foreground">Multiple Choice Grid</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-blue-500">~</span>
                      <span className="text-foreground">Checkbox Grid</span>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">~ Basic support with fallback to original form</p>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-semibold text-foreground mb-6">
                User Experience Enhancements
              </h2>
              
              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm">
                    ⌨️
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">
                      Keyboard Navigation
                    </h3>
                    <p className="text-foreground">
                      Desktop users can navigate with keyboard shortcuts (M to continue, N to go back). 
                      Optimized for accessibility and power users.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm">
                    📊
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">
                      Progress Tracking
                    </h3>
                    <p className="text-foreground">
                      Visual progress bar shows completion status. Users always know how much is left, 
                      reducing abandonment and improving completion rates.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm">
                    ↩️
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">
                      Easy Navigation
                    </h3>
                    <p className="text-foreground">
                      Users can easily go back to previous questions to review or modify their answers. 
                      Flexible navigation without losing progress.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm">
                    ✅
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">
                      Smart Validation
                    </h3>
                    <p className="text-foreground">
                      Preserves all original form validation rules. Required fields, format validation, 
                      and custom constraints work exactly as designed.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-semibold text-foreground mb-6">
                Data & Integration
              </h2>
              
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-green-900 dark:text-green-100 mb-4">
                  Seamless Google Forms Integration
                </h3>
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold text-green-800 dark:text-green-200 mb-2">
                      Direct Submission
                    </h4>
                    <ul className="list-disc list-inside text-green-700 dark:text-green-300 space-y-1 text-sm">
                      <li>Responses go directly to your Google Form</li>
                      <li>No data migration or export needed</li>
                      <li>Maintains all original functionality</li>
                      <li>Google Sheets integration preserved</li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-green-800 dark:text-green-200 mb-2">
                      Privacy & Security
                    </h4>
                    <ul className="list-disc list-inside text-green-700 dark:text-green-300 space-y-1 text-sm">
                      <li>No permanent data storage</li>
                      <li>Responses processed in memory only</li>
                      <li>Direct submission to Google servers</li>
                      <li>Full HTTPS encryption</li>
                    </ul>
                  </div>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-semibold text-foreground mb-6">
                Customization Options
              </h2>
              
              <div className="grid md:grid-cols-2 gap-8">
                <div>
                  <h3 className="text-lg font-semibold text-foreground mb-3">
                    Theme Library
                  </h3>
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <div className="w-4 h-4 bg-indigo-500 rounded"></div>
                      <span className="text-foreground">Indigo - Professional and modern</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-4 h-4 bg-emerald-500 rounded"></div>
                      <span className="text-foreground">Emerald - Fresh and natural</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-4 h-4 bg-purple-500 rounded"></div>
                      <span className="text-foreground">Purple - Creative and bold</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-4 h-4 bg-rose-500 rounded"></div>
                      <span className="text-foreground">Rose - Warm and inviting</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-4 h-4 bg-orange-500 rounded"></div>
                      <span className="text-foreground">Orange - Energetic and vibrant</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-foreground mb-3">
                    Branding Features
                  </h3>
                  <ul className="list-disc list-inside text-foreground space-y-2">
                    <li>Consistent color application</li>
                    <li>Custom gradient backgrounds</li>
                    <li>Theme persistence across sessions</li>
                    <li>Professional styling throughout</li>
                    <li>Mobile-optimized appearance</li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-foreground mb-6">
                Performance & Reliability
              </h2>
              
              <div className="grid md:grid-cols-3 gap-6">
                <div className="text-center p-6 bg-muted/40 rounded-lg hover-lift animate-fade-in-up">
                  <div className="text-3xl font-bold text-primary mb-2">⚡</div>
                  <h3 className="font-semibold text-foreground mb-2">Fast Loading</h3>
                  <p className="text-sm text-foreground">Optimized for quick form parsing and rendering</p>
                </div>

                <div className="text-center p-6 bg-muted/40 rounded-lg hover-lift animate-fade-in-up anim-delay-75">
                  <div className="text-3xl font-bold text-primary mb-2">🛡️</div>
                  <h3 className="font-semibold text-foreground mb-2">Reliable</h3>
                  <p className="text-sm text-foreground">Robust error handling and fallback options</p>
                </div>

                <div className="text-center p-6 bg-muted/40 rounded-lg hover-lift animate-fade-in-up anim-delay-150">
                  <div className="text-3xl font-bold text-primary mb-2">🔄</div>
                  <h3 className="font-semibold text-foreground mb-2">Always Updated</h3>
                  <p className="text-sm text-foreground">Continuous improvements and new features</p>
                </div>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-foreground mb-6">
                Ready to Transform Your Forms?
              </h2>
              <p className="text-foreground mb-6">
                Experience the difference that beautiful, user-friendly forms can make for your response rates and user satisfaction.
              </p>
              <Link href="/" className="inline-flex items-center px-6 py-3 bg-primary text-primary-foreground font-medium rounded-lg hover:bg-primary-hover transition-colors">
                Get Started with Fyll →
              </Link>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}