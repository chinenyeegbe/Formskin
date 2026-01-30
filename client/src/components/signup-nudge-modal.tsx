import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Clock, Gift, Lock } from "lucide-react";

interface SignupNudgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  context: "afterCreation" | "beforeExpiry" | "expired";
  expiresAt?: Date;
}

export function SignupNudgeModal({ isOpen, onClose, context, expiresAt }: SignupNudgeModalProps) {
  const [, navigate] = useLocation();
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const handleSignup = () => {
    setIsLoading(true);
    console.log('[SignupNudgeModal] Navigating to signup');
    navigate("/signup");
  };

  const handleLogin = () => {
    setIsLoading(true);
    navigate("/auth/login");
  };

  // Calculate time until expiry
  const getTimeUntilExpiry = () => {
    if (!expiresAt) return null;
    const now = new Date();
    const diff = expiresAt.getTime() - now.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m`;
    return "Expiring now";
  };

  const timeLeft = getTimeUntilExpiry();

  const getTitleAndMessage = () => {
    switch (context) {
      case "afterCreation":
        return {
          title: "Save Your Form Forever",
          message: "Your form link will expire in 24 hours. Create a free account now to save it permanently and access all your forms in one place.",
          icon: Gift,
        };
      case "beforeExpiry":
        return {
          title: "Your Link Expires Soon",
          message: `Your form will expire in ${timeLeft}. Sign up to save it and all your future forms.`,
          icon: Clock,
        };
      case "expired":
        return {
          title: "Link Has Expired",
          message: "This form link has expired. Create an account to keep your forms forever.",
          icon: Lock,
        };
      default:
        return {
          title: "Save Your Form",
          message: "Create an account to save your forms permanently.",
          icon: Gift,
        };
    }
  };

  const { title, message, icon: Icon } = getTitleAndMessage();

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 transform transition-all">
        {/* Icon */}
        <div className="flex justify-center mb-6">
          <div className="bg-gradient-to-br from-indigo-100 to-purple-100 p-4 rounded-full">
            <Icon className="w-8 h-8 text-indigo-600" />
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

        {/* Benefits if afterCreation or beforeExpiry */}
        {(context === "afterCreation" || context === "beforeExpiry") && (
          <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg p-4 mb-8 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center flex-shrink-0 mt-0.5">
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              </div>
              <span className="text-sm text-gray-700">Save all your forms permanently</span>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center flex-shrink-0 mt-0.5">
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              </div>
              <span className="text-sm text-gray-700">Manage all forms from one dashboard</span>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center flex-shrink-0 mt-0.5">
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              </div>
              <span className="text-sm text-gray-700">Upgrade for unlimited forms</span>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-3">
          <Button
            onClick={handleSignup}
            disabled={isLoading}
            className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-base py-6"
          >
            Create Free Account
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
            
            {context !== "expired" && (
              <Button
                onClick={onClose}
                disabled={isLoading}
                variant="outline"
                className="flex-1 text-base py-6"
              >
                {context === "afterCreation" ? "Maybe Later" : "Cancel"}
              </Button>
            )}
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
