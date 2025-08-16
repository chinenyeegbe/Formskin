import { Link } from "wouter";

export default function Cookies() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8">
          <div className="mb-8">
            <Link href="/" className="text-primary hover:text-primary-dark text-sm font-medium">
              ← Back to Home
            </Link>
          </div>

          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-8">
            Cookie Policy
          </h1>

          <div className="prose prose-gray dark:prose-invert max-w-none">
            <p className="text-gray-600 dark:text-gray-300 mb-8">
              <strong>Last updated:</strong> {new Date().toLocaleDateString()}
            </p>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                1. What Are Cookies
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                Cookies are small text files stored on your device when you visit our website. They help us 
                provide you with a better experience by remembering your preferences and improving our service.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                2. Types of Cookies We Use
              </h2>
              
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                    Essential Cookies (Required)
                  </h3>
                  <p className="text-gray-700 dark:text-gray-300 mb-2">
                    These cookies are necessary for FormFlow to function properly:
                  </p>
                  <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1">
                    <li><strong>Theme Preferences:</strong> Remember your chosen color theme</li>
                    <li><strong>Session Management:</strong> Maintain your form customization session</li>
                    <li><strong>Security:</strong> Protect against malicious requests</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                    Analytics Cookies (Optional)
                  </h3>
                  <p className="text-gray-700 dark:text-gray-300 mb-2">
                    These help us understand how you use FormFlow to improve our service:
                  </p>
                  <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1">
                    <li><strong>Usage Statistics:</strong> Anonymous data about feature usage</li>
                    <li><strong>Performance Monitoring:</strong> Page load times and errors</li>
                    <li><strong>User Journey:</strong> How users navigate through the application</li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                3. Cookie Details
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-gray-300 dark:border-gray-600">
                  <thead>
                    <tr className="bg-gray-100 dark:bg-gray-700">
                      <th className="border border-gray-300 dark:border-gray-600 px-4 py-2 text-left text-gray-900 dark:text-white">
                        Cookie Name
                      </th>
                      <th className="border border-gray-300 dark:border-gray-600 px-4 py-2 text-left text-gray-900 dark:text-white">
                        Purpose
                      </th>
                      <th className="border border-gray-300 dark:border-gray-600 px-4 py-2 text-left text-gray-900 dark:text-white">
                        Duration
                      </th>
                      <th className="border border-gray-300 dark:border-gray-600 px-4 py-2 text-left text-gray-900 dark:text-white">
                        Type
                      </th>
                    </tr>
                  </thead>
                  <tbody className="text-gray-700 dark:text-gray-300">
                    <tr>
                      <td className="border border-gray-300 dark:border-gray-600 px-4 py-2">formflow_theme</td>
                      <td className="border border-gray-300 dark:border-gray-600 px-4 py-2">Stores your selected theme</td>
                      <td className="border border-gray-300 dark:border-gray-600 px-4 py-2">30 days</td>
                      <td className="border border-gray-300 dark:border-gray-600 px-4 py-2">Essential</td>
                    </tr>
                    <tr>
                      <td className="border border-gray-300 dark:border-gray-600 px-4 py-2">formflow_session</td>
                      <td className="border border-gray-300 dark:border-gray-600 px-4 py-2">Maintains your session</td>
                      <td className="border border-gray-300 dark:border-gray-600 px-4 py-2">Session</td>
                      <td className="border border-gray-300 dark:border-gray-600 px-4 py-2">Essential</td>
                    </tr>
                    <tr>
                      <td className="border border-gray-300 dark:border-gray-600 px-4 py-2">_analytics</td>
                      <td className="border border-gray-300 dark:border-gray-600 px-4 py-2">Anonymous usage statistics</td>
                      <td className="border border-gray-300 dark:border-gray-600 px-4 py-2">1 year</td>
                      <td className="border border-gray-300 dark:border-gray-600 px-4 py-2">Analytics</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                4. Managing Your Cookie Preferences
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                You have control over how cookies are used:
              </p>
              
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                    Browser Settings
                  </h3>
                  <p className="text-gray-700 dark:text-gray-300">
                    Most browsers allow you to control cookies through their settings. You can typically:
                  </p>
                  <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1 mt-2">
                    <li>Block all cookies</li>
                    <li>Block third-party cookies only</li>
                    <li>Delete existing cookies</li>
                    <li>Receive notifications when cookies are set</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                    FormFlow Settings
                  </h3>
                  <p className="text-gray-700 dark:text-gray-300">
                    We provide controls for optional cookies:
                  </p>
                  <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-1 mt-2">
                    <li>Analytics cookies can be disabled without affecting functionality</li>
                    <li>Theme preferences will be lost if essential cookies are disabled</li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                5. Third-Party Cookies
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                FormFlow may include content or services from third parties that use their own cookies:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                <li><strong>Google Forms:</strong> When processing Google Forms, Google's cookies may be involved</li>
                <li><strong>Analytics Services:</strong> Anonymous analytics may use third-party services</li>
                <li><strong>CDN Services:</strong> Content delivery networks may set performance cookies</li>
              </ul>
              <p className="text-gray-700 dark:text-gray-300 mt-4">
                These third-party cookies are governed by their respective privacy policies.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                6. Browser-Specific Instructions
              </h2>
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Google Chrome</h3>
                  <p className="text-gray-700 dark:text-gray-300">
                    Settings → Privacy and security → Cookies and other site data
                  </p>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Mozilla Firefox</h3>
                  <p className="text-gray-700 dark:text-gray-300">
                    Settings → Privacy & Security → Cookies and Site Data
                  </p>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Safari</h3>
                  <p className="text-gray-700 dark:text-gray-300">
                    Preferences → Privacy → Manage Website Data
                  </p>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Microsoft Edge</h3>
                  <p className="text-gray-700 dark:text-gray-300">
                    Settings → Cookies and site permissions → Cookies and site data
                  </p>
                </div>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                7. Updates to This Policy
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                We may update this Cookie Policy to reflect changes in our practices or legal requirements. 
                Updates will be posted on this page with a revised date.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                8. Contact Us
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                If you have questions about our use of cookies, please contact us:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mt-4">
                <li>Email: privacy@formflow.app</li>
                <li>Website: <Link href="/" className="text-primary hover:underline">FormFlow.app</Link></li>
              </ul>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}