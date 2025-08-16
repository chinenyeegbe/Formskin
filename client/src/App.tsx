import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme-context";
import { Footer } from "@/components/footer";
import { useAuth } from "@/hooks/useAuth";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import Landing from "@/pages/landing";
import Dashboard from "@/pages/dashboard";
import FormCustomization from "@/pages/form-customization";
import FormDisplay from "@/pages/form-display";
import ThankYou from "@/pages/thank-you";
import Privacy from "@/pages/privacy";
import Terms from "@/pages/terms";
import Cookies from "@/pages/cookies";
import HowItWorks from "@/pages/how-it-works";
import Features from "@/pages/features";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex-grow">
        <Switch>
          {isLoading || !isAuthenticated ? (
            <>
              <Route path="/" component={Landing} />
              <Route path="/form/:formId" component={FormDisplay} />
              <Route path="/thank-you" component={ThankYou} />
              <Route path="/privacy" component={Privacy} />
              <Route path="/terms" component={Terms} />
              <Route path="/cookies" component={Cookies} />
              <Route path="/how-it-works" component={HowItWorks} />
              <Route path="/features" component={Features} />
              <Route component={() => <Landing />} />
            </>
          ) : (
            <>
              <Route path="/" component={Dashboard} />
              <Route path="/dashboard" component={Dashboard} />
              <Route path="/create" component={Home} />
              <Route path="/customize/:formId" component={FormCustomization} />
              <Route path="/form/:formId" component={FormDisplay} />
              <Route path="/thank-you" component={ThankYou} />
              <Route path="/privacy" component={Privacy} />
              <Route path="/terms" component={Terms} />
              <Route path="/cookies" component={Cookies} />
              <Route path="/how-it-works" component={HowItWorks} />
              <Route path="/features" component={Features} />
              <Route component={NotFound} />
            </>
          )}
        </Switch>
      </div>
      {(isLoading || !isAuthenticated) && <Footer />}
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
