import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function ThankYou() {
  const [, navigate] = useLocation();

  const handleCreateNewForm = () => {
    navigate("/");
  };

  const handleShareExperience = async () => {
    const shareUrl = window.location.origin;
    const shareText = "Check out FormFlow - transform any Google Form into a beautiful Typeform-style experience!";
    
    try {
      if (navigator.share) {
        await navigator.share({
          title: "FormFlow - Transform Google Forms",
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

  const currentDateTime = new Date().toLocaleString();

  return (
    <section className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-white to-emerald-50 pt-16 pb-16">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 text-center mb-12">
        <div className="mb-8">
          <div className="w-20 h-20 bg-gradient-to-r from-green-500 to-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6 animate-bounce">
            <div className="text-white text-2xl">✓</div>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            Thank You!
          </h1>
          <p className="text-xl text-gray-600 mb-8">
            Your response has been submitted successfully and is now available in the original Google Sheet.
          </p>
        </div>

        <Card className="shadow-xl mb-8">
          <CardContent className="p-8">
            <div className="flex items-center justify-center space-x-4 mb-6">
              <div className="text-2xl text-green-600">📊</div>
              <div className="text-gray-400">→</div>
              <div className="text-2xl text-green-600">📋</div>
              <div className="text-gray-400">→</div>
              <div className="text-2xl text-green-600">📈</div>
            </div>
            <p className="text-gray-600 mb-4">
              Your data has been automatically saved to the form creator's Google Sheet for analysis.
            </p>
            <div className="text-sm text-gray-500 bg-gray-50 rounded-lg p-4">
              ℹ️ Response submitted on {currentDateTime}
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col sm:flex-row gap-4">
          <Button
            className="flex-1 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
            onClick={handleCreateNewForm}
          >
            ✨ Transform Another Form
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            onClick={handleShareExperience}
          >
            🔗 Share FormFlow
          </Button>
        </div>
      </div>
    </section>
  );
}
