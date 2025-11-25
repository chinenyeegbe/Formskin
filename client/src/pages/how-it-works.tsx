import { Link } from "wouter";
import { HowItWorksSEO } from "@/components/seo-head";

export default function HowItWorks() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <HowItWorksSEO />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8">
          <div className="mb-8">
            <Link href="/" className="text-primary hover:text-primary-dark text-sm font-medium">
              ← Back to Home
            </Link>
          </div>

          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-8">
            How Formskin Works
          </h1>

          <div className="prose prose-gray dark:prose-invert max-w-none">
            <p className="text-xl text-gray-600 dark:text-gray-300 mb-8">
              Transform your Google Forms into beautiful, engaging experiences in just a few simple steps.
            </p>

            <section className="mb-12">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-6">
                Step-by-Step Process
              </h2>
              
              <div className="space-y-8">
                <div className="flex gap-6">
                  <div className="flex-shrink-0">
                    <div className="w-12 h-12 bg-primary text-white rounded-full flex items-center justify-center text-xl font-bold">
                      1
                    </div>
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                      Paste Your Google Form URL
                    </h3>
                    <p className="text-gray-700 dark:text-gray-300">
                      Copy the shareable link from your Google Form and paste it into Formskin. 
                      We'll automatically parse all your questions, options, and form structure.
                    </p>
                  </div>
                </div>

                <div className="flex gap-6">
                  <div className="flex-shrink-0">
                    <div className="w-12 h-12 bg-primary text-white rounded-full flex items-center justify-center text-xl font-bold">
                      2
                    </div>
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                      Customize Your Theme
                    </h3>
                    <p className="text-gray-700 dark:text-gray-300">
                      Choose from our beautiful color themes or create your own custom branding. 
                      Your theme will be applied throughout the entire form experience.
                    </p>
                  </div>
                </div>

                <div className="flex gap-6">
                  <div className="flex-shrink-0">
                    <div className="w-12 h-12 bg-primary text-white rounded-full flex items-center justify-center text-xl font-bold">
                      3
                    </div>
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                      Share Your Enhanced Form
                    </h3>
                    <p className="text-gray-700 dark:text-gray-300">
                      Get a shareable link to your new Typeform-style experience. 
                      Users will enjoy one question per screen with smooth transitions.
                    </p>
                  </div>
                </div>

                <div className="flex gap-6">
                  <div className="flex-shrink-0">
                    <div className="w-12 h-12 bg-primary text-white rounded-full flex items-center justify-center text-xl font-bold">
                      4
                    </div>
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                      Collect Responses Seamlessly
                    </h3>
                    <p className="text-gray-700 dark:text-gray-300">
                      All responses are submitted directly to your original Google Form and 
                      appear in your connected Google Sheets - no data migration needed!
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-6">
                Technical Details
              </h2>
              
              <div className="grid md:grid-cols-2 gap-8">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                    Form Parsing
                  </h3>
                  <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                    <li>Automatically detects all 12 Google Forms question types</li>
                    <li>Extracts options from multiple choice and checkbox questions</li>
                    <li>Preserves required field validation</li>
                    <li>Maintains original field mapping for submissions</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                    Enhanced Experience
                  </h3>
                  <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                    <li>One question per screen presentation</li>
                    <li>Smooth animations and transitions</li>
                    <li>Progress tracking and navigation</li>
                    <li>Mobile-responsive design</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                    Data Handling
                  </h3>
                  <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                    <li>Direct submission to Google Forms</li>
                    <li>No permanent data storage</li>
                    <li>Maintains Google Sheets integration</li>
                    <li>Preserves all original functionality</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                    Customization
                  </h3>
                  <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                    <li>Multiple color themes available</li>
                    <li>Custom branding options</li>
                    <li>Shareable themed links</li>
                    <li>Consistent styling throughout</li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-6">
                Supported Question Types
              </h2>
              
              <div className="grid md:grid-cols-3 gap-4">
                <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Text Inputs</h4>
                  <ul className="text-sm text-gray-700 dark:text-gray-300 space-y-1">
                    <li>• Short answer</li>
                    <li>• Paragraph text</li>
                  </ul>
                </div>

                <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Choice Questions</h4>
                  <ul className="text-sm text-gray-700 dark:text-gray-300 space-y-1">
                    <li>• Multiple choice</li>
                    <li>• Checkboxes</li>
                    <li>• Dropdown</li>
                  </ul>
                </div>

                <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Rating & Scale</h4>
                  <ul className="text-sm text-gray-700 dark:text-gray-300 space-y-1">
                    <li>• Linear scale</li>
                    <li>• Star rating</li>
                  </ul>
                </div>

                <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Date & Time</h4>
                  <ul className="text-sm text-gray-700 dark:text-gray-300 space-y-1">
                    <li>• Date picker</li>
                    <li>• Time input</li>
                  </ul>
                </div>

                <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg">
                  <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Advanced</h4>
                  <ul className="text-sm text-gray-700 dark:text-gray-300 space-y-1">
                    <li>• File upload</li>
                    <li>• Grid questions</li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-6">
                Requirements
              </h2>
              
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-100 mb-3">
                  For Formskin to work with your Google Form:
                </h3>
                <ul className="list-disc list-inside text-blue-800 dark:text-blue-200 space-y-2">
                  <li>Your Google Form must be set to "Anyone with the link" can respond</li>
                  <li>The form should not require sign-in to submit responses</li>
                  <li>Use the public sharing link (ends with /viewform), not the edit link</li>
                  <li>Form must be published and accessible</li>
                </ul>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-6">
                Ready to Get Started?
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-6">
                Transform your Google Forms into engaging experiences that your users will love to interact with.
              </p>
              <Link href="/" className="inline-flex items-center px-6 py-3 bg-primary text-white font-medium rounded-lg hover:bg-primary-dark transition-colors">
                Start Creating Beautiful Forms →
              </Link>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}