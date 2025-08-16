import { Link } from "wouter";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-white border-t border-gray-200 mt-auto pt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex flex-col sm:flex-row justify-between items-center text-center sm:text-left">
          <p className="text-gray-500 text-sm">
            © {currentYear} FormFlow. All rights reserved.
          </p>
          <div className="flex items-center space-x-6 mt-2 sm:mt-0">
            <Link href="/privacy" className="text-gray-500 hover:text-gray-700 text-sm transition-colors">
              Privacy
            </Link>
            <Link href="/terms" className="text-gray-500 hover:text-gray-700 text-sm transition-colors">
              Terms
            </Link>
            <Link href="/how-it-works" className="text-gray-500 hover:text-gray-700 text-sm transition-colors">
              How It Works
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}