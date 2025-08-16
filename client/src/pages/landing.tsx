import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Link } from 'wouter';
import { ArrowRight, Zap, Palette, Share2, BarChart3 } from 'lucide-react';

export default function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
      {/* Header */}
      <header className="container mx-auto px-4 py-6">
        <nav className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-lg"></div>
            <span className="text-xl font-bold text-gray-900">FormFlow</span>
          </div>
          <Button
            onClick={() => window.location.href = "/api/login"}
            className="bg-indigo-600 hover:bg-indigo-700"
          >
            Sign In
          </Button>
        </nav>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-4 py-20 text-center">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6">
            Transform Google Forms into
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">
              {" "}Beautiful Experiences
            </span>
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
            Convert your Google Forms into modern, one-question-per-screen interfaces 
            with smooth transitions and enhanced user experience. Keep all your existing 
            data flow to Google Sheets.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              size="lg"
              onClick={() => window.location.href = "/api/login"}
              className="bg-indigo-600 hover:bg-indigo-700 text-lg px-8 py-4"
            >
              Get Started Free
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <Link href="/demo">
              <Button size="lg" variant="outline" className="text-lg px-8 py-4">
                View Demo
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="container mx-auto px-4 py-20">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">
            Why Choose FormFlow?
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Keep your Google Forms workflow while delivering a premium user experience
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
          <Card className="text-center hover:shadow-lg transition-shadow">
            <CardHeader>
              <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <Zap className="h-6 w-6 text-indigo-600" />
              </div>
              <CardTitle className="text-lg">Lightning Fast</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600">
                Transform any Google Form in seconds. Just paste the link and go live immediately.
              </p>
            </CardContent>
          </Card>

          <Card className="text-center hover:shadow-lg transition-shadow">
            <CardHeader>
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <Palette className="h-6 w-6 text-purple-600" />
              </div>
              <CardTitle className="text-lg">Beautiful Themes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600">
                Choose from elegant color schemes and customize the look to match your brand.
              </p>
            </CardContent>
          </Card>

          <Card className="text-center hover:shadow-lg transition-shadow">
            <CardHeader>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <Share2 className="h-6 w-6 text-green-600" />
              </div>
              <CardTitle className="text-lg">Easy Sharing</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600">
                Share via link or embed anywhere. Responses flow directly to your Google Sheet.
              </p>
            </CardContent>
          </Card>

          <Card className="text-center hover:shadow-lg transition-shadow">
            <CardHeader>
              <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <BarChart3 className="h-6 w-6 text-orange-600" />
              </div>
              <CardTitle className="text-lg">Keep Your Data</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600">
                All responses go directly to your original Google Sheet. No data migration needed.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-white py-20">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              How It Works
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Transform your forms in three simple steps
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            <div className="text-center">
              <div className="w-16 h-16 bg-indigo-600 rounded-full flex items-center justify-center mx-auto mb-6 text-white text-xl font-bold">
                1
              </div>
              <h3 className="text-xl font-semibold mb-4">Paste Your Form Link</h3>
              <p className="text-gray-600">
                Copy your Google Form sharing link and paste it into FormFlow. 
                We'll automatically parse all questions and options.
              </p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-indigo-600 rounded-full flex items-center justify-center mx-auto mb-6 text-white text-xl font-bold">
                2
              </div>
              <h3 className="text-xl font-semibold mb-4">Customize the Design</h3>
              <p className="text-gray-600">
                Choose from beautiful color themes and customize the experience 
                to match your brand and style preferences.
              </p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-indigo-600 rounded-full flex items-center justify-center mx-auto mb-6 text-white text-xl font-bold">
                3
              </div>
              <h3 className="text-xl font-semibold mb-4">Share & Collect</h3>
              <p className="text-gray-600">
                Share your beautiful form or embed it anywhere. All responses 
                automatically appear in your original Google Sheet.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-4 py-20 text-center">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-4xl font-bold text-gray-900 mb-6">
            Ready to Transform Your Forms?
          </h2>
          <p className="text-lg text-gray-600 mb-8">
            Join thousands of users who have already improved their form experience with FormFlow.
          </p>
          <Button
            size="lg"
            onClick={() => window.location.href = "/api/login"}
            className="bg-indigo-600 hover:bg-indigo-700 text-lg px-8 py-4"
          >
            Start Free Today
            <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-50 py-12">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <div className="w-6 h-6 bg-gradient-to-r from-indigo-600 to-purple-600 rounded"></div>
                <span className="font-bold text-gray-900">FormFlow</span>
              </div>
              <p className="text-gray-600">
                Transform Google Forms into beautiful, engaging experiences.
              </p>
            </div>
            
            <div>
              <h4 className="font-semibold text-gray-900 mb-4">Product</h4>
              <div className="space-y-2">
                <Link href="/features">
                  <a className="text-gray-600 hover:text-gray-900 block">Features</a>
                </Link>
                <Link href="/how-it-works">
                  <a className="text-gray-600 hover:text-gray-900 block">How it Works</a>
                </Link>
                <Link href="/demo">
                  <a className="text-gray-600 hover:text-gray-900 block">Demo</a>
                </Link>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-gray-900 mb-4">Support</h4>
              <div className="space-y-2">
                <Link href="/help">
                  <a className="text-gray-600 hover:text-gray-900 block">Help Center</a>
                </Link>
                <Link href="/contact">
                  <a className="text-gray-600 hover:text-gray-900 block">Contact</a>
                </Link>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-gray-900 mb-4">Legal</h4>
              <div className="space-y-2">
                <Link href="/privacy">
                  <a className="text-gray-600 hover:text-gray-900 block">Privacy Policy</a>
                </Link>
                <Link href="/terms">
                  <a className="text-gray-600 hover:text-gray-900 block">Terms of Service</a>
                </Link>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-200 mt-8 pt-8 text-center text-gray-600">
            <p>&copy; 2025 FormFlow. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}