import { Link } from "wouter";
import { PrivacySEO } from "@/components/seo-head";

export default function Privacy() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <PrivacySEO />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8">
          <div className="mb-8">
            <Link href="/" className="text-primary hover:text-primary-hover text-sm font-medium">
              ← Back to Home
            </Link>
          </div>

          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-8">
            Privacy Policy
          </h1>

          <div className="prose prose-gray dark:prose-invert max-w-none">
            <div className="mt-8 text-sm text-gray-500 text-center">
              Last updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
            </div>

            <p className="text-gray-600 dark:text-gray-300 mb-8 mt-8">
              This Privacy Policy describes how Fyll (operated by Moldlane) collects, uses, and protects your information.
            </p>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                1. Information We Collect
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                Fyll is designed to enhance your Google Forms experience while maintaining your privacy. We collect minimal information necessary to provide our service:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                <li><strong>Form URLs:</strong> Google Form URLs you provide to create enhanced experiences</li>
                <li><strong>Form Responses:</strong> Temporarily processed to submit to your original Google Form</li>
                <li><strong>Theme Preferences:</strong> Your selected colors and styling choices</li>
                <li><strong>Usage Analytics:</strong> Basic analytics to improve our service (anonymous)</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                2. How We Use Your Information
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                We use your information solely to provide and improve our service:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                <li>Parse and display your Google Forms in our enhanced interface</li>
                <li>Submit responses directly to your original Google Form</li>
                <li>Remember your theme preferences for future visits</li>
                <li>Analyze usage patterns to improve functionality (anonymized data only)</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                3. Data Storage and Security
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                Your data security is our priority:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                <li><strong>Secure Database Storage:</strong> Form metadata and structure stored securely in our database for reliability</li>
                <li><strong>Response Processing:</strong> Form responses are processed and immediately submitted to Google Forms - not stored permanently</li>
                <li><strong>Caching:</strong> Form structure cached to improve performance and reduce load times</li>
                <li><strong>Secure Transmission:</strong> All data encrypted in transit using HTTPS with security headers</li>
                <li><strong>No Personal Data Collection:</strong> We don't store personal information from form responses</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                4. Third-Party Services
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                Fyll integrates with external services:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                <li><strong>Google Forms:</strong> We parse public Google Forms and submit responses directly to Google's servers</li>
                <li><strong>Analytics:</strong> Anonymous usage analytics to improve our service</li>
                <li><strong>Hosting:</strong> Secure hosting on managed cloud infrastructure</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                5. Your Rights
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                You have the following rights regarding your data:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                <li><strong>Access:</strong> Request information about data we process</li>
                <li><strong>Deletion:</strong> Request deletion of cached form data</li>
                <li><strong>Portability:</strong> Your form responses remain in your Google account</li>
                <li><strong>Opt-out:</strong> Disable analytics cookies via browser settings</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                6. Cookies and Tracking
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                We use minimal cookies for essential functionality:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                <li><strong>Essential Cookies:</strong> Remember your theme preferences</li>
                <li><strong>Analytics Cookies:</strong> Anonymous usage statistics (optional)</li>
                <li><strong>No Tracking:</strong> We don't track users across other websites</li>
              </ul>
              <p className="text-gray-700 dark:text-gray-300 mt-4">
                See our <Link href="/cookies" className="text-primary hover:underline">Cookie Policy</Link> for more details.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                7. Updates to This Policy
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                We may update this Privacy Policy to reflect changes in our practices or legal requirements.
                Updates will be posted on this page with a revised "Last updated" date. Continued use of
                Fyll after updates constitutes acceptance of the revised policy.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                8. Contact Us
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                If you have questions about this Privacy Policy or our data practices, please contact us:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mt-4">
                <li>Email: privacy@fyll.cc</li>
                <li>Website: <Link href="/" className="text-primary hover:underline">Fyll.cc</Link></li>
              </ul>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}