import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useSupabaseAuth } from "@/contexts/SupabaseAuthContext";
import { Settings, LogOut, LayoutDashboard, ChevronDown, User, CreditCard } from "lucide-react";

export function Navbar() {
    const [location, navigate] = useLocation();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
    const { user, loading, signOut } = useSupabaseAuth();

    const scrollToSection = (sectionId: string) => {
        if (location !== "/") {
            navigate("/");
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

    const handleSignOut = async () => {
        try {
            await signOut();
            setIsUserMenuOpen(false);
            navigate("/");
        } catch (error) {
            console.error("Failed to sign out:", error);
        }
    };

    const isLoggedIn = !loading && !!user;
    const userEmail = user?.email || "";
    const userInitial = userEmail ? userEmail[0].toUpperCase() : "U";

    const navLink =
        "flex items-center gap-1.5 transition-colors font-medium bg-transparent border-none cursor-pointer";

    return (
        <nav className="fixed top-0 w-full bg-background/70 backdrop-blur-xl border-b border-border z-50 animate-fade-in-down">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    <div
                        className="flex items-center space-x-2 cursor-pointer transition-transform duration-200 hover:scale-[1.02] active:scale-95"
                        onClick={() => handleNavClick("/")}
                        data-testid="logo-home"
                    >
                        <img src="/logo.svg" className="w-8 h-8 object-contain" alt="Fyll Logo" />
                        <span className="text-xl font-bold text-foreground tracking-tight">Fyll</span>
                    </div>

                    {/* Desktop Navigation */}
                    <div className="hidden md:flex items-center space-x-8">
                        {isLoggedIn ? (
                            <>
                                <button
                                    onClick={() => handleNavClick("/dashboard")}
                                    className={`${navLink} ${location === "/dashboard" ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
                                >
                                    <LayoutDashboard className="w-4 h-4" />
                                    Dashboard
                                </button>
                                <button
                                    onClick={() => handleNavClick("/pricing")}
                                    className={`${navLink} ${location === "/pricing" ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
                                >
                                    <CreditCard className="w-4 h-4" />
                                    Pricing
                                </button>
                                <button
                                    onClick={() => handleNavClick("/settings")}
                                    className={`${navLink} ${location === "/settings" ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
                                >
                                    <Settings className="w-4 h-4" />
                                    Settings
                                </button>

                                {/* User dropdown */}
                                <div className="relative">
                                    <button
                                        onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-muted hover:bg-secondary transition-colors cursor-pointer border border-border"
                                    >
                                        <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-semibold">
                                            {userInitial}
                                        </div>
                                        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform duration-200 ${isUserMenuOpen ? "rotate-180" : ""}`} />
                                    </button>

                                    {isUserMenuOpen && (
                                        <>
                                            <div className="fixed inset-0 z-40" onClick={() => setIsUserMenuOpen(false)} />
                                            <div className="absolute right-0 mt-2 w-64 bg-popover rounded-xl shadow-lg border border-border py-2 z-50 animate-scale-in origin-top-right">
                                                <div className="px-4 py-3 border-b border-border">
                                                    <p className="text-sm font-medium text-foreground truncate">{userEmail}</p>
                                                    <p className="text-xs text-muted-foreground mt-0.5">Signed in</p>
                                                </div>
                                                <button
                                                    onClick={() => { handleNavClick("/settings"); setIsUserMenuOpen(false); }}
                                                    className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-foreground hover:bg-muted transition-colors cursor-pointer border-none bg-transparent text-left"
                                                >
                                                    <User className="w-4 h-4 text-muted-foreground" />
                                                    Account Settings
                                                </button>
                                                <div className="border-t border-border mt-1 pt-1">
                                                    <button
                                                        onClick={handleSignOut}
                                                        className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors cursor-pointer border-none bg-transparent text-left"
                                                    >
                                                        <LogOut className="w-4 h-4" />
                                                        Sign Out
                                                    </button>
                                                </div>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </>
                        ) : (
                            <>
                                <button
                                    onClick={() => handleNavClick("/", "features")}
                                    className="text-muted-foreground hover:text-foreground transition-colors font-medium bg-transparent border-none cursor-pointer"
                                >
                                    Features
                                </button>
                                <button
                                    onClick={() => handleNavClick("/", "how-it-works")}
                                    className="text-muted-foreground hover:text-foreground transition-colors font-medium bg-transparent border-none cursor-pointer"
                                >
                                    How It Works
                                </button>
                                <button
                                    onClick={() => handleNavClick("/pricing")}
                                    className="text-muted-foreground hover:text-foreground transition-colors font-medium bg-transparent border-none cursor-pointer"
                                >
                                    Pricing
                                </button>
                                <Button onClick={() => handleNavClick("/signup")}>
                                    Log In / Sign Up
                                </Button>
                            </>
                        )}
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
                <div className="md:hidden bg-background border-t border-border py-4 px-4 space-y-4 shadow-lg animate-fade-in-down">
                    {isLoggedIn ? (
                        <>
                            <div className="flex items-center gap-3 pb-3 border-b border-border">
                                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-semibold">
                                    {userInitial}
                                </div>
                                <p className="text-sm font-medium text-foreground truncate">{userEmail}</p>
                            </div>
                            <button
                                onClick={() => handleNavClick("/dashboard")}
                                className="flex items-center gap-2 w-full text-left py-2 text-muted-foreground hover:text-foreground font-medium"
                            >
                                <LayoutDashboard className="w-4 h-4" />
                                Dashboard
                            </button>
                            <button
                                onClick={() => handleNavClick("/pricing")}
                                className="flex items-center gap-2 w-full text-left py-2 text-muted-foreground hover:text-foreground font-medium"
                            >
                                <CreditCard className="w-4 h-4" />
                                Pricing
                            </button>
                            <button
                                onClick={() => handleNavClick("/settings")}
                                className="flex items-center gap-2 w-full text-left py-2 text-muted-foreground hover:text-foreground font-medium"
                            >
                                <Settings className="w-4 h-4" />
                                Settings
                            </button>
                            <div className="pt-3 border-t border-border">
                                <Button onClick={handleSignOut} variant="outline" className="w-full justify-center text-destructive border-destructive/30 hover:bg-destructive/10">
                                    <LogOut className="w-4 h-4 mr-2" />
                                    Sign Out
                                </Button>
                            </div>
                        </>
                    ) : (
                        <>
                            <button
                                onClick={() => handleNavClick("/", "features")}
                                className="block w-full text-left py-2 text-muted-foreground hover:text-foreground font-medium"
                            >
                                Features
                            </button>
                            <button
                                onClick={() => handleNavClick("/", "how-it-works")}
                                className="block w-full text-left py-2 text-muted-foreground hover:text-foreground font-medium"
                            >
                                How It Works
                            </button>
                            <button
                                onClick={() => handleNavClick("/pricing")}
                                className="block w-full text-left py-2 text-muted-foreground hover:text-foreground font-medium"
                            >
                                Pricing
                            </button>
                            <div className="pt-4 flex flex-col space-y-3">
                                <Button onClick={() => handleNavClick("/signup")} className="w-full justify-center">
                                    Log In / Sign Up
                                </Button>
                            </div>
                        </>
                    )}
                </div>
            )}
        </nav>
    );
}
