import { useLocation } from "wouter";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { CreatorSignupModal } from "@/components/creator-signup-modal";
import { CheckCircle2, Sparkles, Zap, ShieldCheck, Share2, BarChart3 } from "lucide-react";

export default function ThankYou() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [showCreatorSignup, setShowCreatorSignup] = useState(!user);

  const handleCreateNewForm = () => {
    if (!user) {
      setShowCreatorSignup(true);
    } else {
      navigate("/");
    }
  };

  const handleShareExperience = async () => {
    const shareUrl = window.location.origin;
    const shareText = "Stop using ugly Google Forms. Check out Fyll to transform them into beautiful experiences!";

    try {
      if (navigator.share) {
        await navigator.share({
          title: "Fyll - Transform Google Forms",
          text: shareText,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch (error) {
      console.log('Share cancelled or failed');
    }
  };

  return (
    <>
      <section className="min-h-screen flex flex-col items-center justify-center bg-[#0B0F19] text-white relative overflow-hidden pt-16 pb-16">
        {/* Background Effects */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-teal-500/10 blur-[120px]" />
          <div className="absolute top-[40%] -right-[10%] w-[40%] h-[40%] rounded-full bg-emerald-500/10 blur-[120px]" />
        </div>

        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 w-full">

          {/* Success Animation / Icon */}
          <div className="mb-8 relative inline-block">
            <div className="absolute inset-0 bg-teal-500/20 blur-2xl rounded-full" />
            <div className="relative w-20 h-20 bg-gradient-to-tr from-teal-500 to-emerald-400 rounded-full flex items-center justify-center shadow-lg shadow-teal-500/20 border border-teal-400/30">
              <CheckCircle2 className="w-10 h-10 text-white" />
            </div>
          </div>

          {/* Main Content */}
          <div className="mb-10 space-y-4">
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-white drop-shadow-sm">
              Thanks for submitting.
            </h1>
            <p className="text-lg text-slate-400 max-w-lg mx-auto leading-relaxed">
              Are <span className="italic text-slate-300">you</span> still using ugly Google Forms?<br className="hidden sm:block" />
              Beautify yours with Fyll.
            </p>
          </div>

          {/* Conversion Card */}
          <div className="bg-slate-900/50 backdrop-blur-xl border border-white/10 rounded-2xl p-6 md:p-8 shadow-2xl mx-auto max-w-lg">

            <div className="flex flex-col sm:flex-row gap-4 mb-8">
              <Button
                size="lg"
                className="flex-1 bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-white font-semibold py-6 rounded-xl shadow-lg shadow-teal-500/25 transition-all text-base border border-teal-400/20"
                onClick={handleCreateNewForm}
                data-testid="button-create-form"
              >
                <Sparkles className="w-5 h-5 mr-2" />
                Beautify your Google Form for free
              </Button>
            </div>

            {/* Feature Badges */}
            <div className="grid grid-cols-2 gap-4 border-t border-white/5 pt-6">
              <div className="flex items-center gap-2 text-sm text-slate-400 justify-center">
                <Zap className="w-4 h-4 text-emerald-400" />
                <span>Zero Coding</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-400 justify-center">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Syncs to Sheets</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-400 justify-center">
                <BarChart3 className="w-4 h-4 text-emerald-400" />
                <span>Deep Analytics</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-400 justify-center">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Unlimited Responses</span>
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-white/5 flex justify-center">
              <button
                onClick={handleShareExperience}
                className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-300 transition-colors"
              >
                <Share2 className="w-4 h-4" />
                Share Fyll with a friend
              </button>
            </div>
          </div>
        </div>
      </section>

      <CreatorSignupModal
        isOpen={showCreatorSignup}
        onClose={() => setShowCreatorSignup(false)}
        context="afterCreation"
        formTitle="Your Next Form"
      />
    </>
  );
}
