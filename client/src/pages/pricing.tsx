import { Link } from "wouter";
import { Navbar } from "@/components/navbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";

export default function Pricing() {
    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Navbar />

            <main className="flex-grow pt-24 pb-16 px-4 sm:px-6 lg:px-8">
                <div className="max-w-7xl mx-auto text-center">
                    <h1 className="text-4xl font-bold text-gray-900 mb-4">Simple, Transparent Pricing</h1>
                    <p className="text-xl text-gray-600 mb-12 max-w-2xl mx-auto">
                        Everything you need to create beautiful forms, for free.
                    </p>

                    <div className="flex justify-center">
                        <Card className="w-full max-w-md border-primary shadow-lg relative overflow-hidden">
                            <div className="absolute top-0 right-0 bg-primary text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                                POPULAR
                            </div>
                            <CardHeader className="text-center pt-10 pb-2">
                                <CardTitle className="text-3xl font-bold text-gray-900">Free Forever</CardTitle>
                                <CardDescription className="text-lg text-gray-600 mt-2">
                                    For individuals and teams
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="flex flex-col items-center pb-8">
                                <div className="text-5xl font-bold text-gray-900 my-6">
                                    $0<span className="text-xl text-gray-500 font-normal">/mo</span>
                                </div>

                                <ul className="space-y-4 text-left w-full px-6">
                                    <li className="flex items-center">
                                        <svg className="w-5 h-5 text-green-500 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        <span className="text-gray-700">Unlimited Forms</span>
                                    </li>
                                    <li className="flex items-center">
                                        <svg className="w-5 h-5 text-green-500 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        <span className="text-gray-700">Unlimited Responses</span>
                                    </li>
                                    <li className="flex items-center">
                                        <svg className="w-5 h-5 text-green-500 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        <span className="text-gray-700">All Theme Colors</span>
                                    </li>
                                    <li className="flex items-center">
                                        <svg className="w-5 h-5 text-green-500 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        <span className="text-gray-700">Google Sheets Integration</span>
                                    </li>
                                    <li className="flex items-center">
                                        <svg className="w-5 h-5 text-green-500 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        <span className="text-gray-700">Secure Data Handling</span>
                                    </li>
                                </ul>
                            </CardContent>
                            <CardFooter className="pb-8 px-8">
                                <Link href="/signup" className="w-full">
                                    <Button className="w-full text-lg py-6 bg-primary hover:bg-primary-hover shadow-md">
                                        Get Started Free
                                    </Button>
                                </Link>
                                <p className="text-xs text-center text-gray-500 mt-4 w-full">
                                    No credit card required. Up and running in minutes.
                                </p>
                            </CardFooter>
                        </Card>
                    </div>
                </div>
            </main>
        </div>
    );
}
