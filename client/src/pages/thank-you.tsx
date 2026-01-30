import { useLocation } from "wouter";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context";
import { CreatorSignupModal } from "@/components/creator-signup-modal";

export default function ThankYou() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [showCreatorSignup, setShowCreatorSignup] = useState(!user);

  const handleCreateNewForm = () => {
    console.log('[ThankYou] Navigating to create new form');
    navigate("/");
  };

  const handleShareExperience = async () => {
    console.log('[ThankYou] Share button clicked');
    const shareUrl = window.location.origin;
    const shareText = "Check out Fyll - transform any Google Form into a beautiful Typeform-style experience!";
    
    try {
      if (navigator.share) {
        await navigator.share({
          title: "Fyll - Transform Google Forms",
          text: shareText,
          url: shareUrl,
        });
      } else {
        // Fallback: copy to clipboard
        await navigator.clipboard.writeText(shareUrl);
        // You could add a toast notification here
      }
    } catch (error) {
      // User cancelled or sharing failed
      console.log('Share cancelled or failed');
    }
  };

  return (
    <>
      <section className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-white to-emerald-50 pt-16 pb-16">
        <div className="max-w-lg mx-auto px-4 sm:px-6 lg:px-8 text-center">
          {/* Success Icon */}
          <div className="w-24 h-24 bg-gradient-to-r from-green-500 to-emerald-500 rounded-full flex items-center justify-center mx-auto mb-8 shadow-lg">
            <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </div>

          {/* Main Content */}
          <div className="mb-12">
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Thank You!
            </h1>
            <p className="text-lg text-gray-600">
              Your response has been submitted successfully.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="space-y-4">
            <Button
              size="lg"
              className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white py-4 rounded-xl shadow-lg hover:shadow-xl transition-all"
              onClick={handleCreateNewForm}
              data-testid="button-create-form"
            >
              <span className="text-lg">✨ Create Your Own Beautiful Form</span>
            </Button>
            
            <Button
              size="lg"
              variant="outline"
              className="w-full py-4 rounded-xl border-2 hover:bg-gray-50 transition-all"
              onClick={handleShareExperience}
              data-testid="button-share-formskin"
            >
              <span className="text-lg">🔗 Share Fyll</span>
            </Button>
          </div>
        </div>
      </section>

      {/* Touchpoint V1: Visitor signup CTA */}
      <CreatorSignupModal
        isOpen={showCreatorSignup}
        onClose={() => setShowCreatorSignup(false)}
        context="afterCreation"
        formTitle="Your Next Form"
      />
    </>
  );
}
