import { Link } from "wouter";

export default function Terms() {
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
            Terms of Service
          </h1>

          <div className="prose prose-gray dark:prose-invert max-w-none">
            <p className="text-gray-600 dark:text-gray-300 mb-8">
              <strong>Last updated:</strong> {new Date().toLocaleDateString()}
            </p>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                1. Acceptance of Terms
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                By accessing or using Fyll, you agree to be bound by these Terms of Service and our Privacy Policy.
                If you do not agree to these terms, please do not use our service.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                2. Description of Service
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                Fyll is a web application that transforms Google Forms into enhanced, Typeform-style interfaces with:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                <li>One question per screen presentation</li>
                <li>Smooth transitions and animations</li>
                <li>Custom theming and branding</li>
                <li>Direct submission to original Google Forms</li>
                <li>Mobile-responsive design</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                3. User Responsibilities
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                When using Fyll, you agree to:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                <li>Only use publicly accessible Google Forms you own or have permission to enhance</li>
                <li>Ensure your Google Forms comply with applicable laws and regulations</li>
                <li>Not use the service for illegal, harmful, or abusive purposes</li>
                <li>Respect intellectual property rights and privacy of others</li>
                <li>Not attempt to reverse engineer, hack, or compromise our service</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                4. Google Forms Integration
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                Fyll enhances Google Forms but does not replace them:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                <li>Your Google Form must be publicly accessible for our service to work</li>
                <li>Responses are submitted directly to your original Google Form</li>
                <li>Data collection and storage remain under Google's terms and your Google account</li>
                <li>We are not responsible for Google Forms functionality or availability</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                5. Service Availability
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                While we strive to provide reliable service, Fyll is provided "as is" without warranties:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mt-4">
                <li>Service may be temporarily unavailable for maintenance or technical issues</li>
                <li>We reserve the right to modify or discontinue features with notice</li>
                <li>No guarantee of 100% uptime or error-free operation</li>
                <li>Third-party dependencies (Google Forms) may affect functionality</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                6. Intellectual Property
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                Ownership and rights regarding Fyll:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                <li>Fyll software and design are proprietary to Fyll</li>
                <li>Your Google Forms and responses remain your property</li>
                <li>You grant us limited rights to process your forms for service provision</li>
                <li>No claim is made on your form content or collected data</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                7. Limitation of Liability
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                To the fullest extent permitted by law, Fyll and its operators shall not be liable for:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mt-4">
                <li>Loss of data or form responses</li>
                <li>Interruption of business or lost profits</li>
                <li>Indirect, incidental, or consequential damages</li>
                <li>Issues with Google Forms integration or Google's services</li>
                <li>User-generated content or form responses</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                8. Payments, Subscriptions, and Refunds
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                Fyll offers both free and premium subscription tiers. For our paid plans, the following terms apply:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mt-4">
                <li>Subscriptions are billed in advance on a monthly or annual basis and automatically renew unless cancelled.</li>
                <li>You may cancel your subscription at any time. Upon cancellation, your premium access remains active until the end of your current billing cycle.</li>
                <li><strong>Refund Policy:</strong> Because Fyll provides a Free tier allowing you to fully test the service before upgrading, <strong>we generally do not offer refunds or credits for partial months of service or for periods where your account remains unused.</strong></li>
                <li><strong>Exceptions:</strong> We understand things happen. First-time subscribers on an Annual plan may request a full or prorated refund within the first 7 days of their initial purchase. Other refund requests are evaluated on a case-by-case basis at our sole discretion (e.g., in the event of severe technical failures).</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                9. Termination
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                Either party may terminate the use of Fyll at any time:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mt-4">
                <li>You may stop using the service at any time</li>
                <li>We may terminate or suspend access for violations of these terms</li>
                <li>Cached data will be removed upon termination</li>
                <li>Your Google Forms and responses remain unaffected</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                10. Changes to Terms
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                We reserve the right to modify these Terms of Service at any time. Updated terms will be
                posted on this page with a revised date. Continued use after changes constitutes acceptance
                of the revised terms.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                11. Governing Law
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                These Terms of Service are governed by applicable laws. Any disputes will be resolved
                through appropriate legal channels.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                12. Contact Information
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                For questions about these Terms of Service, please contact us:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mt-4">
                <li>Email: legal@fyll.cc</li>
                <li>Website: <Link href="/" className="text-primary hover:underline">Fyll.com</Link></li>
              </ul>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}