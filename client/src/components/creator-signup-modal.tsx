import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Zap, BarChart3, Lock } from "lucide-react";

interface CreatorSignupModalProps {
  isOpen: boolean;
  onClose: () => void;
  context: "afterCreation" | "beforeSharing" | "beforeExpiry" | "afterSharing";
  formTitle?: string;
  formId?: string;
}

export function CreatorSignupModal({ isOpen, onClose, context, formTitle, formId }: CreatorSignupModalProps) {
  const [, navigate] = useLocation();
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const handleSignup = () => {
    setIsLoading(true);
    const params = new URLSearchParams();
    if (formId) {
      params.append('claim_form_id', formId);
    }
    console.log('[CreatorSignupModal] Navigating to signup with params:', params.toString());
    navigate(`/signup?${params.toString()}`);
  };

  const handleLogin = () => {
    setIsLoading(true);
    const params = new URLSearchParams();
    if (formId) {
      params.append('claim_form_id', formId);
    }
    navigate(`/auth/login?${params.toString()}`);
  };

  const getTitleAndMessage = () => {
    switch (context) {
      case "afterCreation":
        return {
          title: "Save Your Beautiful Form",
          message: `Your form "${formTitle}" is looking amazing! Create a free account to save it permanently—no 24-hour expiry.`,
          icon: Zap,
          primaryCTA: "Save This Form",
        };
      case "beforeSharing":
        return {
          title: "Get Analytics & Insights",
          message: "Create an account to see who's responding to your form, track completion rates, and manage all your forms from one dashboard.",
          icon: BarChart3,
          primaryCTA: "Create Account",
        };
      case "afterSharing":
        return {
          title: "Link Copied! Want to Track Responses?",
          message: "Create a free account to see who fills out your form, track completion rates, and manage all your forms from one dashboard.",
          icon: BarChart3,
          primaryCTA: "Create Free Account",
        };
      case "beforeExpiry":
        return {
          title: "Your Form Expires in 2 Hours",
          message: "Sign up now to save this form forever and never lose your work again.",
          icon: Lock,
          primaryCTA: "Save Now",
        };
      default:
        return {
          title: "Save Your Form",
          message: "Create an account to save your forms permanently.",
          icon: Zap,
          primaryCTA: "Get Started",
        };
    }
  };

  const { title, message, icon: Icon, primaryCTA } = getTitleAndMessage();

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 transform transition-all">
        {/* Icon */}
        <div className="flex justify-center mb-6">
          <div className="bg-gradient-to-br from-blue-100 to-indigo-100 p-4 rounded-full">
            <Icon className="w-8 h-8 text-blue-600" />
          </div>
        </div>

        {/* Title */}
        <h2 className="text-2xl font-bold text-gray-900 text-center mb-3">
          {title}
        </h2>

        {/* Message */}
        <p className="text-gray-600 text-center mb-8 leading-relaxed">
          {message}
        </p>

        {/* Benefits */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4 mb-8 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center flex-shrink-0 mt-0.5">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            </div>
            <span className="text-sm text-gray-700">Your forms never expire</span>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center flex-shrink-0 mt-0.5">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            </div>
            <span className="text-sm text-gray-700">View form analytics & responses</span>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center flex-shrink-0 mt-0.5">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            </div>
            <span className="text-sm text-gray-700">Manage unlimited forms</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          <Button
            onClick={handleSignup}
            disabled={isLoading}
            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-base py-6"
          >
            {primaryCTA}
          </Button>
          
          <div className="flex gap-2">
            <Button
              onClick={handleLogin}
              disabled={isLoading}
              variant="outline"
              className="flex-1 text-base py-6"
            >
              Sign In
            </Button>
            
            <Button
              onClick={onClose}
              disabled={isLoading}
              variant="outline"
              className="flex-1 text-base py-6"
            >
              {context === "afterCreation" ? "Skip" : "Maybe Later"}
            </Button>
          </div>
        </div>

        {/* Footer message */}
        <p className="text-xs text-gray-500 text-center mt-6">
          Free account. No credit card required.
        </p>
      </div>
    </div>
  );
}
