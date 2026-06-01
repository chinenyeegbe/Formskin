import { Link, useLocation } from "wouter";

export function Footer() {
  const currentYear = new Date().getFullYear();
  const [location, navigate] = useLocation();

  const scrollToHowItWorks = (e: React.MouseEvent) => {
    e.preventDefault();
    if (location !== "/") {
      navigate("/");
      setTimeout(() => {
        const element = document.getElementById("how-it-works");
        if (element) element.scrollIntoView({ behavior: "smooth" });
      }, 150);
    } else {
      const element = document.getElementById("how-it-works");
      if (element) element.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <footer className="bg-card border-t border-border mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-3 text-center sm:text-left">
          <div className="flex items-center gap-2">
            <img src="/logo.svg" className="w-5 h-5 object-contain" alt="" aria-hidden="true" />
            <p className="text-muted-foreground text-sm">
              © {currentYear} Fyll. All rights reserved.
            </p>
          </div>
          <div className="flex items-center space-x-6">
            <Link href="/privacy" className="text-muted-foreground hover:text-foreground text-sm transition-colors">
              Privacy
            </Link>
            <Link href="/terms" className="text-muted-foreground hover:text-foreground text-sm transition-colors">
              Terms
            </Link>
            <a
              href="#how-it-works"
              onClick={scrollToHowItWorks}
              className="text-muted-foreground hover:text-foreground text-sm transition-colors cursor-pointer"
            >
              How It Works
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}