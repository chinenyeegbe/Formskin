import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme-context";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import FormCustomization from "@/pages/form-customization";
import FormDisplay from "@/pages/form-display";
import ThankYou from "@/pages/thank-you";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/customize/:formId" component={FormCustomization} />
      <Route path="/form/:formId" component={FormDisplay} />
      <Route path="/thank-you" component={ThankYou} />
      <Route component={NotFound} />
    </Switch>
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
