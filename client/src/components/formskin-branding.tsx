import { Link, useLocation } from "wouter";
import { useState } from "react";

interface FormskinBrandingProps {
  showCreatorCTA?: boolean;
  onShowSignup?: () => void;
  isPremium?: boolean;
}

export function FormskinBranding({ showCreatorCTA = true, onShowSignup, isPremium = false }: FormskinBrandingProps) {
  const [, navigate] = useLocation();

  // Hide watermark for premium form owners
  if (isPremium) return null;

  const handleCreateForm = () => {
    if (onShowSignup) {
      onShowSignup();
    } else {
      navigate("/");
    }
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 flex flex-col items-center justify-end" data-testid="formskin-branding">
      {/* Privacy Disclaimer (Dark, prominent Fyll UI) */}
      <div className="w-full bg-slate-900/90 text-white text-[10px] sm:text-xs py-1.5 px-4 text-center backdrop-blur-sm border-t border-white/10 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
        <p className="flex items-center justify-center gap-1.5 opacity-90 flex-wrap">
          <span className="flex items-center gap-1.5 font-medium text-white">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            This is a Google Form beautifully styled by Fyll.
          </span>
          {' '}
          <span className="text-gray-300">
            Your responses go directly to Google — we never access or store your data.
          </span>
        </p>
      </div>

      {/* Branding Bar */}
      <div className="w-full flex items-center justify-between py-2 px-4 bg-white/95 backdrop-blur-sm border-t border-gray-100 shadow-sm">
        {/* Left side - Branding */}
        <Link href="/" className="group flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 transition-colors" data-testid="link-formskin-home">
          <span>Created with</span>
          <span className="font-semibold bg-gradient-to-r from-teal-500 to-emerald-500 bg-clip-text text-transparent group-hover:from-teal-600 group-hover:to-emerald-600">
            Fyll
          </span>
          <svg
            className="w-4 h-4 text-gray-400 group-hover:text-gray-600 transition-colors"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M14 5l7 7m0 0l-7 7m7-7H3"
            />
          </svg>
        </Link>

        {/* Right side - V2 Visitor CTA */}
        {showCreatorCTA && (
          <button
            onClick={handleCreateForm}
            className="text-xs font-semibold text-teal-600 hover:text-teal-700 transition-colors underline"
            data-testid="button-make-form"
          >
            Make your own →
          </button>
        )}
      </div>
    </div>
  );
}
