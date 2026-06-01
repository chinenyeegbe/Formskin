import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Navbar } from "@/components/navbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Check, X, Zap, Clock, Shield, HelpCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { initializePaddle, openCheckout } from "@/lib/paddle";
import { useAuth } from "@/lib/auth-context";

export default function Pricing() {
    const [isAnnual, setIsAnnual] = useState(true);
    const { toast } = useToast();
    const [waitlistEmail, setWaitlistEmail] = useState("");
    const [waitlistPlan, setWaitlistPlan] = useState("");
    const [isWaitlistOpen, setIsWaitlistOpen] = useState(false);
    const { user } = useAuth();

    // Initialize Paddle on mount
    useEffect(() => {
        initializePaddle();
    }, []);

    // Auto-trigger checkout if user just logged in with a purchase intent
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        if (params.get('action') === 'checkout' && user) {
            const intentStr = localStorage.getItem('fyll_checkout_intent');
            if (intentStr) {
                localStorage.removeItem('fyll_checkout_intent');
                const priceId = import.meta.env.VITE_PADDLE_STARTER_PRICE_ID;
                if (priceId) {
                    // Small delay to ensure Paddle is initialized
                    setTimeout(() => {
                        openCheckout(priceId, user.email, user.id);
                    }, 1500);
                }
            }
        }
    }, [user]);

    const handleStarterCheckout = () => {
        const priceId = import.meta.env.VITE_PADDLE_STARTER_PRICE_ID;
        if (!user) {
            // Save intent so post-login redirect brings them back to checkout
            localStorage.setItem('fyll_checkout_intent', JSON.stringify({
                priceId: priceId || 'starter',
                billing: isAnnual ? 'yearly' : 'monthly'
            }));
            window.location.href = `/signup?redirectTo=/pricing&action=checkout`;
            return;
        }
        if (!priceId) {
            toast({ title: 'Configuration Error', description: 'Payment system is not configured yet.', variant: 'destructive' });
            return;
        }
        openCheckout(priceId, user.email, user.id);
    };

    const handleJoinWaitlist = async () => {
        if (!waitlistEmail) return;
        try {
            await apiRequest('POST', '/api/waitlist', { email: waitlistEmail, plan: waitlistPlan });
            toast({ title: "Success", description: "You've been added to the waitlist!" });
            setIsWaitlistOpen(false);
            setWaitlistEmail("");
        } catch (error) {
            toast({ title: "Error", description: "Failed to join waitlist", variant: "destructive" });
        }
    };

    const openWaitlist = (plan: string) => {
        setWaitlistPlan(plan);
        setIsWaitlistOpen(true);
    };

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Navbar />

            <main className="flex-grow pt-24 pb-16 px-4 sm:px-6 lg:px-8">
                <div className="max-w-7xl mx-auto text-center">
                    <h1 className="text-4xl font-bold text-foreground mb-4 animate-fade-in-up">Simple, Transparent Pricing</h1>
                    <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto animate-fade-in-up anim-delay-75">
                        Choose the plan that fits your needs. Start for free, upgrade as you grow.
                    </p>

                    <div className="flex items-center justify-center mb-12 space-x-4">
                        <Label htmlFor="billing-mode" className={`cursor-pointer ${!isAnnual ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}>Monthly</Label>
                        <Switch
                            id="billing-mode"
                            checked={isAnnual}
                            onCheckedChange={setIsAnnual}
                        />
                        <Label htmlFor="billing-mode" className={`cursor-pointer ${isAnnual ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}>
                            Yearly <span className="text-green-500 text-xs ml-1">(Save $60)</span>
                        </Label>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 max-w-7xl mx-auto mb-20">
                        {/* Free Account Tier */}
                        <Card className="w-full border-primary/20 shadow-md relative overflow-hidden hover-lift animate-fade-in-up">
                            <CardHeader className="text-center pt-8 pb-4">
                                <CardTitle className="text-2xl font-bold text-foreground">Free</CardTitle>
                                <CardDescription className="text-muted-foreground mt-2">
                                    For individuals just starting out
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="flex flex-col items-center pb-6">
                                <div className="text-4xl font-bold text-foreground my-4">
                                    $0<span className="text-lg text-muted-foreground font-normal">/mo</span>
                                </div>
                                <p className="text-sm text-muted-foreground mb-6">Free forever, upgrade anytime</p>

                                <ul className="space-y-4 text-left w-full px-4 text-sm">
                                    <li className="flex items-start">
                                        <Check className="w-5 h-5 text-green-500 mr-2 flex-shrink-0" />
                                        <span className="text-foreground">Forms persist forever</span>
                                    </li>
                                    <li className="flex items-start">
                                        <Check className="w-5 h-5 text-green-500 mr-2 flex-shrink-0" />
                                        <span className="text-foreground">3 Active Forms limit</span>
                                    </li>
                                    <li className="flex items-start">
                                        <Check className="w-5 h-5 text-green-500 mr-2 flex-shrink-0" />
                                        <span className="text-foreground">Basic analytics</span>
                                    </li>
                                    <li className="flex items-start">
                                        <Check className="w-5 h-5 text-green-500 mr-2 flex-shrink-0" />
                                        <span className="text-foreground">"Quiet Authority" theme</span>
                                    </li>
                                </ul>
                            </CardContent>
                            <CardFooter className="pb-8 px-6 mt-auto">
                                <Link href="/signup?plan=free" className="w-full">
                                    <Button className="w-full">
                                        Sign Up Free
                                    </Button>
                                </Link>
                            </CardFooter>
                        </Card>

                        {/* Starter Tier */}
                        <Card className="w-full border-primary shadow-lg transform scale-105 z-10 relative hover-lift animate-fade-in-up anim-delay-75">
                            <div className="absolute top-0 left-0 right-0 h-1 bg-primary"></div>
                            <CardHeader className="text-center pt-8 pb-4">
                                <CardTitle className="text-2xl font-bold text-foreground">Starter</CardTitle>
                                <CardDescription className="text-muted-foreground mt-2">
                                    Remove friction & look professional
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="flex flex-col items-center pb-6">
                                <div className="text-4xl font-bold text-foreground my-4">
                                    ${isAnnual ? '10' : '15'}<span className="text-lg text-muted-foreground font-normal">/mo</span>
                                </div>
                                <p className="text-sm text-muted-foreground mb-6">
                                    {isAnnual ? 'Billed $120 yearly' : 'Billed monthly'}
                                </p>

                                <ul className="space-y-4 text-left w-full px-4 text-sm">
                                    <li className="flex items-start">
                                        <Check className="w-5 h-5 text-green-500 mr-2 flex-shrink-0" />
                                        <span className="text-foreground">Everything in Free</span>
                                    </li>
                                    <li className="flex items-start">
                                        <Check className="w-5 h-5 text-green-500 mr-2 flex-shrink-0" />
                                        <span className="text-foreground font-medium">Remove FYLL watermark</span>
                                    </li>
                                    <li className="flex items-start">
                                        <Check className="w-5 h-5 text-green-500 mr-2 flex-shrink-0" />
                                        <span className="text-foreground">Unlimited forms & responses</span>
                                    </li>
                                    <li className="flex items-start">
                                        <Check className="w-5 h-5 text-green-500 mr-2 flex-shrink-0" />
                                        <span className="text-foreground">Advanced analytics</span>
                                    </li>
                                </ul>
                            </CardContent>
                            <CardFooter className="pb-8 px-6 mt-auto">
                                <Button
                                    className="w-full"
                                    onClick={handleStarterCheckout}
                                >
                                    Get Started
                                </Button>
                            </CardFooter>
                        </Card>

                        {/* Pro Tier (Waitlist) */}
                        <Card className="w-full border-border shadow-sm relative opacity-90 hover-lift animate-fade-in-up anim-delay-150">
                            <CardHeader className="text-center pt-8 pb-4">
                                <CardTitle className="text-2xl font-bold text-foreground">Pro</CardTitle>
                                <CardDescription className="text-muted-foreground mt-2">
                                    For power users
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="flex flex-col items-center pb-6">
                                <div className="text-4xl font-bold text-foreground my-4">
                                    $29<span className="text-lg text-muted-foreground font-normal">/mo</span>
                                </div>
                                <p className="text-sm text-muted-foreground mb-6">Coming Soon</p>

                                <ul className="space-y-4 text-left w-full px-4 text-sm text-muted-foreground">
                                    <li className="flex items-start">
                                        <Check className="w-5 h-5 text-muted-foreground mr-2 flex-shrink-0" />
                                        <span>Custom Fonts</span>
                                    </li>
                                    <li className="flex items-start">
                                        <Check className="w-5 h-5 text-muted-foreground mr-2 flex-shrink-0" />
                                        <span>Moldlane Integration</span>
                                    </li>
                                    <li className="flex items-start">
                                        <Check className="w-5 h-5 text-muted-foreground mr-2 flex-shrink-0" />
                                        <span>Priority Support</span>
                                    </li>
                                </ul>
                            </CardContent>
                            <CardFooter className="pb-8 px-6 mt-auto">
                                <Button onClick={() => openWaitlist("pro")} variant="outline" className="w-full">
                                    Join Waitlist
                                </Button>
                            </CardFooter>
                        </Card>

                        {/* Teams Tier (Waitlist) */}
                        <Card className="w-full border-border shadow-sm relative opacity-90 hover-lift animate-fade-in-up anim-delay-200">
                            <CardHeader className="text-center pt-8 pb-4">
                                <CardTitle className="text-2xl font-bold text-foreground">Teams</CardTitle>
                                <CardDescription className="text-muted-foreground mt-2">
                                    For collaboration
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="flex flex-col items-center pb-6">
                                <div className="text-4xl font-bold text-foreground my-4">
                                    $49<span className="text-lg text-muted-foreground font-normal">/mo</span>
                                </div>
                                <p className="text-sm text-muted-foreground mb-6">Coming Soon</p>

                                <ul className="space-y-4 text-left w-full px-4 text-sm text-muted-foreground">
                                    <li className="flex items-start">
                                        <Check className="w-5 h-5 text-muted-foreground mr-2 flex-shrink-0" />
                                        <span>5 Team Members</span>
                                    </li>
                                    <li className="flex items-start">
                                        <Check className="w-5 h-5 text-muted-foreground mr-2 flex-shrink-0" />
                                        <span>Shared Workspaces</span>
                                    </li>
                                    <li className="flex items-start">
                                        <Check className="w-5 h-5 text-muted-foreground mr-2 flex-shrink-0" />
                                        <span>Admin Controls</span>
                                    </li>
                                </ul>
                            </CardContent>
                            <CardFooter className="pb-8 px-6 mt-auto">
                                <Button onClick={() => openWaitlist("teams")} variant="outline" className="w-full">
                                    Join Waitlist
                                </Button>
                            </CardFooter>
                        </Card>
                    </div>

                    <Dialog open={isWaitlistOpen} onOpenChange={setIsWaitlistOpen}>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Join the {waitlistPlan === 'pro' ? 'Pro' : 'Teams'} Waitlist</DialogTitle>
                                <DialogDescription>
                                    Enter your email to be notified when this plan becomes available.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="py-4">
                                <Input
                                    placeholder="name@example.com"
                                    type="email"
                                    value={waitlistEmail}
                                    onChange={(e) => setWaitlistEmail(e.target.value)}
                                />
                            </div>
                            <DialogFooter>
                                <Button variant="outline" onClick={() => setIsWaitlistOpen(false)}>Cancel</Button>
                                <Button onClick={handleJoinWaitlist}>Join Waitlist</Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>

                    {/* FAQ Section */}
                    <div className="max-w-3xl mx-auto text-left mb-16">
                        <h2 className="text-3xl font-bold text-foreground mb-8 text-center">Frequently Asked Questions</h2>
                        <Accordion type="single" collapsible className="w-full">
                            <AccordionItem value="item-2">
                                <AccordionTrigger>Can I remove the FYLL watermark?</AccordionTrigger>
                                <AccordionContent>
                                    Yes, the Starter plan ($15/month) allows you to remove the FYLL watermark and gives you more control over your form's branding and layout.
                                </AccordionContent>
                            </AccordionItem>
                            <AccordionItem value="item-3">
                                <AccordionTrigger>What is the "Quiet Authority" theme?</AccordionTrigger>
                                <AccordionContent>
                                    "Quiet Authority" is our default, professionally designed theme available on the Free tier. It provides a clean, polished look that enhances your form's credibility without needing complex customization.
                                </AccordionContent>
                            </AccordionItem>
                            <AccordionItem value="item-4">
                                <AccordionTrigger>Do you offer a Pro or Team plan?</AccordionTrigger>
                                <AccordionContent>
                                    Yes, we have Pro and Team plans in development that will include advanced features like Moldlane integration, custom fonts, and team collaboration. Join our waitlist to be notified when they launch.
                                </AccordionContent>
                            </AccordionItem>
                            <AccordionItem value="item-5">
                                <AccordionTrigger>What are the billing cycles?</AccordionTrigger>
                                <AccordionContent>
                                    We offer both monthly and yearly billing options. Paying yearly saves you about 20% compared to monthly billing. You can switch between billing cycles at any time.
                                </AccordionContent>
                            </AccordionItem>
                            <AccordionItem value="item-6">
                                <AccordionTrigger>Can I upgrade or downgrade my plan?</AccordionTrigger>
                                <AccordionContent>
                                    Yes, you can upgrade or downgrade your plan at any time from your dashboard. When upgrading, the change is immediate and you'll be charged the difference. When downgrading, the change takes effect at the end of your current billing cycle.
                                </AccordionContent>
                            </AccordionItem>
                            <AccordionItem value="item-7">
                                <AccordionTrigger>What is your refund policy?</AccordionTrigger>
                                <AccordionContent>
                                    We offer a 14-day money-back guarantee for all paid plans. If you're not satisfied with Fyll within the first 14 days, contact our support team for a full refund.
                                </AccordionContent>
                            </AccordionItem>
                            <AccordionItem value="item-8">
                                <AccordionTrigger>Do you offer Enterprise pricing?</AccordionTrigger>
                                <AccordionContent>
                                    Yes, for organizations with specific security, compliance, or volume needs, we offer Enterprise plans. Please contact our sales team to discuss your requirements.
                                </AccordionContent>
                            </AccordionItem>
                            <AccordionItem value="item-9">
                                <AccordionTrigger>What happens if I downgrade to the Free plan?</AccordionTrigger>
                                <AccordionContent>
                                    If you downgrade to the Free plan, you will lose access to Starter features like watermark removal and advanced analytics. Your forms will remain active, but they will display the FYLL branding. You will also be subject to the Free plan limits (up to 3 active forms).
                                </AccordionContent>
                            </AccordionItem>
                            <AccordionItem value="item-10">
                                <AccordionTrigger>Do I need coding skills to use Fyll?</AccordionTrigger>
                                <AccordionContent>
                                    No, absolutely not! Fyll is designed to be no-code friendly. You can customize your form's design, add branding, and share it without writing a single line of code. However, if you're a developer, we offer custom CSS options and embed codes for deeper integration.
                                </AccordionContent>
                            </AccordionItem>
                        </Accordion>
                    </div>
                </div>
            </main>
        </div>
    );
}
