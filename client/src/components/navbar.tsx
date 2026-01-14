import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";

export function Navbar() {
    const [location, navigate] = useLocation();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    const scrollToSection = (sectionId: string) => {
        if (location !== "/") {
            navigate("/");
            // Short timeout to allow navigation to complete before scrolling
            setTimeout(() => {
                const element = document.getElementById(sectionId);
                if (element) {
                    element.scrollIntoView({ behavior: "smooth" });
                }
            }, 100);
        } else {
            const element = document.getElementById(sectionId);
            if (element) {
                element.scrollIntoView({ behavior: "smooth" });
            }
        }
        setIsMobileMenuOpen(false);
    };

    const handleNavClick = (path: string, sectionId?: string) => {
        if (sectionId) {
            scrollToSection(sectionId);
        } else {
            navigate(path);
            setIsMobileMenuOpen(false);
        }
    };

    return (
        <nav className="fixed top-0 w-full bg-white/80 backdrop-blur-sm border-b border-gray-200 z-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    <div
                        className="flex items-center space-x-2 cursor-pointer"
                        onClick={() => handleNavClick("/")}
                        data-testid="logo-home"
                    >
                        <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                            <span className="text-white text-lg font-bold">F</span>
                        </div>
                        <span className="text-xl font-bold text-gray-900">Fyll</span>
                    </div>

                    {/* Desktop Navigation */}
                    <div className="hidden md:flex items-center space-x-8">
                        <button
                            onClick={() => handleNavClick("/", "features")}
                            className="text-gray-600 hover:text-primary transition-colors font-medium bg-transparent border-none cursor-pointer"
                        >
                            Features
                        </button>
                        <button
                            onClick={() => handleNavClick("/", "how-it-works")}
                            className="text-gray-600 hover:text-primary transition-colors font-medium bg-transparent border-none cursor-pointer"
                        >
                            How It Works
                        </button>
                        <button
                            onClick={() => handleNavClick("/pricing")}
                            className="text-gray-600 hover:text-primary transition-colors font-medium bg-transparent border-none cursor-pointer"
                        >
                            Pricing
                        </button>
                        <Button onClick={() => handleNavClick("/login")} variant="ghost" className="text-gray-600">
                            Sign In
                        </Button>
                        <Button onClick={() => handleNavClick("/signup")} className="bg-primary hover:bg-primary-hover">
                            Get Started
                        </Button>
                    </div>

                    {/* Mobile Menu Button */}
                    <div className="md:hidden flex items-center">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                            className="ml-2"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                {isMobileMenuOpen ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                ) : (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                )}
                            </svg>
                        </Button>
                    </div>
                </div>
            </div>

            {/* Mobile Menu */}
            {isMobileMenuOpen && (
                <div className="md:hidden bg-white border-t border-gray-200 py-4 px-4 space-y-4 shadow-lg">
                    <button
                        onClick={() => handleNavClick("/", "features")}
                        className="block w-full text-left py-2 text-gray-600 hover:text-primary font-medium"
                    >
                        Features
                    </button>
                    <button
                        onClick={() => handleNavClick("/", "how-it-works")}
                        className="block w-full text-left py-2 text-gray-600 hover:text-primary font-medium"
                    >
                        How It Works
                    </button>
                    <button
                        onClick={() => handleNavClick("/pricing")}
                        className="block w-full text-left py-2 text-gray-600 hover:text-primary font-medium"
                    >
                        Pricing
                    </button>
                    <div className="pt-4 flex flex-col space-y-3">
                        <Button onClick={() => handleNavClick("/login")} variant="outline" className="w-full justify-center">
                            Sign In
                        </Button>
                        <Button onClick={() => handleNavClick("/signup")} className="w-full justify-center">
                            Get Started
                        </Button>
                    </div>
                </div>
            )}
        </nav>
    );
}
