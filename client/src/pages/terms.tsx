import { Link } from "wouter";

export default function Terms() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8">
          <div className="mb-8">
            <Link href="/" className="text-primary hover:text-primary-hover text-sm font-medium">
              ← Back to Home
            </Link>
          </div>

          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-8">
            Terms of Service
          </h1>

          <div className="prose prose-gray dark:prose-invert max-w-none">
            <div className="mt-8 text-sm text-gray-500 text-center">
              Last updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
            </div>

            <section className="mb-8 mt-12">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                1. Acceptance of Terms
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                By accessing and using Fyll (operated by Moldlane), you accept and agree to be bound by the terms and provision of this agreement.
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
                4. Acceptable Use Policy (AUP)
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                You are solely responsible for all content collected through forms customized via Fyll. You strictly agree NOT to use Fyll to:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                <li>Create deceptive, fraudulent, or phishing forms impersonating other entities.</li>
                <li>Collect highly sensitive personal information without authorization (e.g., Social Security Numbers, credit card details, passwords).</li>
                <li>Distribute malware, spam, or engage in any unlawful activity.</li>
              </ul>
              <p className="text-gray-700 dark:text-gray-300 mt-4 font-semibold">
                Violation of this AUP will result in immediate, permanent account termination without a refund.
              </p>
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
                6. Service Availability & "As-Is" Warranty Disclaimer
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                FYLL IS PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS, WITHOUT WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED.
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mt-4">
                <li>Moldlane expressly disclaims all warranties, including merchantability, fitness for a particular purpose, and non-infringement.</li>
                <li>We do not guarantee that Fyll will be uninterrupted, secure, or error-free, nor that any data will be preserved indefinitely.</li>
                <li>Fyll is highly dependent on third-party services (like Google Forms); any changes to their APIs or service limits may immediately break Fyll's functionality without notice.</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                7. Intellectual Property
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                Ownership and rights regarding Fyll:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2">
                <li>Fyll software and design are proprietary to Moldlane.</li>
                <li>Your Google Forms and responses remain your property.</li>
                <li>You grant us limited rights to process your forms for service provision.</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                8. Limitation of Liability
              </h2>
              <p className="text-gray-700 dark:text-gray-300 uppercase text-sm mb-4 tracking-wide font-semibold text-red-800 dark:text-red-400">
                Please read this section carefully as it limits Moldlane's legal liability.
              </p>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                To the fullest extent permitted by applicable law, in no event will Moldlane, its affiliates, directors, or employees be liable to you or any third party for any direct, indirect, consequential, exemplary, incidental, special, or punitive damages, including lost profit, lost revenue, loss of data, or other damages arising from your use of the service.
              </p>
              <p className="text-gray-700 dark:text-gray-300 font-bold mb-4">
                Notwithstanding anything to the contrary contained herein, our liability to you for any cause whatsoever and regardless of the form of the action, will at all times be limited to the amount paid, if any, by you to us during the six (6) month period prior to any cause of action arising. If you use the free tier, our total liability is strictly limited to $0.00.
              </p>
            </section>

            <section className="mb-8 p-6 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 rounded-lg">
              <h2 className="text-xl font-semibold text-red-900 dark:text-red-400 mb-3">
                9. Indemnification
              </h2>
              <p className="text-red-800 dark:text-red-300 text-sm">
                You agree to defend, indemnify, and hold Moldlane harmless from and against any loss, damage, liability, claim, or demand, including reasonable attorneys' fees and expenses, made by any third party due to or arising out of: (1) your illicit or unauthorized use of Fyll; (2) any breach of the Acceptable Use Policy; (3) any data or sensitive information you unlawfully collect from respondents using Google Forms skinned by Fyll.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                10. Payments, Subscriptions, and Refunds
              </h2>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                Fyll offers premium subscription tiers processed by our regulated Merchant of Record, <strong>Paddle.com</strong>. The following terms apply:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mt-4">
                <li><strong>Merchant of Record:</strong> Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our orders. Paddle provides all customer service inquiries and handles returns.</li>
                <li>Subscriptions are billed in advance on a monthly or annual basis and automatically renew unless cancelled.</li>
                <li>You may cancel your subscription at any time. Upon cancellation, your premium access remains active until the end of your current billing cycle.</li>
                <li><strong>Refund Policy:</strong> If you are not satisfied with your purchase, you may request a full refund within 14 days of your initial transaction. This 14-day refund window applies unconditionally to all new subscription purchases, in accordance with Paddle's consumer rights policies. Request refunds directly through our support or Paddle.com.</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                11. Termination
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
                12. Changes to Terms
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