import { Link } from "wouter";

export function FormskinBranding() {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-10 flex items-center justify-center py-3 px-4 bg-white/80 backdrop-blur-sm border-t border-gray-200" data-testid="formskin-branding">
      <Link href="/" className="group flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 transition-colors" data-testid="link-formskin-home">
        <span>Created with</span>
        <span className="font-semibold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent group-hover:from-indigo-700 group-hover:to-purple-700">
          Formskin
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
    </div>
  );
}
