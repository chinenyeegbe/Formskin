import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme-context";
import { SupabaseAuthProvider } from "@/contexts/SupabaseAuthContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { Footer } from "@/components/footer";
import { CookieConsent } from "@/components/cookie-consent";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import Signup from "@/pages/signup";
import Dashboard from "@/pages/dashboard";
import FormCustomization from "@/pages/form-customization";
import FormDisplay from "@/pages/form-display";
import GuestFormDisplay from "@/pages/guest-form";
import ThankYou from "@/pages/thank-you";
import Privacy from "@/pages/privacy";
import Terms from "@/pages/terms";
import Cookies from "@/pages/cookies";
import HowItWorks from "@/pages/how-it-works";
import Features from "@/pages/features";
import Pricing from "@/pages/pricing";
import Settings from "@/pages/settings";
import FormAnalytics from "@/pages/form-analytics";
import { AuthCallback } from "@/pages/auth-callback";

function Router() {
  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex-grow">
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/login" component={Signup} />
          <Route path="/signup" component={Signup} />
          <Route path="/dashboard" component={Dashboard} />
          <Route path="/customize/:formId" component={FormCustomization} />
          <Route path="/form/:formId" component={FormDisplay} />
          <Route path="/f/:formId" component={FormDisplay} />
          <Route path="/guest/:token" component={GuestFormDisplay} />
          <Route path="/thank-you" component={ThankYou} />
          <Route path="/privacy" component={Privacy} />
          <Route path="/terms" component={Terms} />
          <Route path="/cookies" component={Cookies} />
          <Route path="/how-it-works" component={HowItWorks} />
          <Route path="/features" component={Features} />
          <Route path="/pricing" component={Pricing} />
          <Route path="/settings" component={Settings} />
          <Route path="/analytics/:formId" component={FormAnalytics} />
          <Route path="/auth/callback" component={AuthCallback} />
          <Route component={NotFound} />
        </Switch>
      </div>
      <Footer />
      <CookieConsent />
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SupabaseAuthProvider>
        <AuthProvider>
          <ThemeProvider>
            <TooltipProvider>
              <Toaster />
              <Router />
            </TooltipProvider>
          </ThemeProvider>
        </AuthProvider>
      </SupabaseAuthProvider>
    </QueryClientProvider>
  );
}

export default App;
