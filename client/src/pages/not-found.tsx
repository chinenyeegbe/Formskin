import React, { useState, useEffect } from 'react';
import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { Home, ArrowRight, FileQuestion, Sparkles, Ghost } from 'lucide-react';

const themes = [
  {
    id: 'minimal',
    icon: Ghost,
    color: 'text-neutral-400',
    bg: 'bg-neutral-50',
    buttonVariant: 'outline' as const,
    title: "Page Not Found",
    description: "The page you are looking for doesn't exist or has been moved.",
  },
  {
    id: 'creative',
    icon: Sparkles,
    color: 'text-indigo-500',
    bg: 'bg-indigo-50/30',
    buttonVariant: 'default' as const,
    title: "Poof! It's Gone.",
    description: "We couldn't find the form you were looking for. Maybe it's time to create something even better?",
  },
  {
    id: 'professional',
    icon: FileQuestion,
    color: 'text-slate-600',
    bg: 'bg-white',
    buttonVariant: 'secondary' as const,
    title: "404 Error",
    description: "We apologize, but the requested resource is not available. You can return home or start a new form.",
  }
];

export default function NotFound() {
  const [theme, setTheme] = useState(themes[0]);

  useEffect(() => {
    // Randomize theme on mount
    const randomTheme = themes[Math.floor(Math.random() * themes.length)];
    setTheme(randomTheme);
  }, []);

  const Icon = theme.icon;

  return (
    <div className={`min-h-screen flex flex-col items-center justify-center p-4 ${theme.bg} transition-colors duration-500`}>
      <div className="max-w-md w-full text-center space-y-8 fade-in">

        {/* Icon & Title */}
        <div className="space-y-4">
          <div className={`mx-auto w-24 h-24 rounded-full flex items-center justify-center bg-white shadow-sm border border-neutral-100 ${theme.color}`}>
            <Icon size={48} strokeWidth={1.5} />
          </div>
          <h1 className="text-4xl font-light tracking-tight text-neutral-900">{theme.title}</h1>
          <p className="text-lg text-neutral-600 leading-relaxed">
            {theme.description}
          </p>
        </div>

        {/* Action Card */}
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-neutral-100 space-y-6">
          <div className="space-y-2">
            <h3 className="font-medium text-neutral-900">While you're here...</h3>
            <p className="text-sm text-neutral-500">
              Turn any boring Google Form into a beautiful, branded experience in seconds.
            </p>
          </div>

          <div className="grid gap-3">
            <Link href="/">
              <Button className="w-full h-12 text-base" variant={theme.buttonVariant}>
                Create a Beautiful Form
                <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>

            <Link href="/">
              <Button variant="ghost" className="w-full text-neutral-500 hover:text-neutral-900">
                <Home className="mr-2 w-4 h-4" />
                Return Home
              </Button>
            </Link>
          </div>
        </div>

        {/* Footer */}
        <p className="text-xs text-neutral-400">
          Powered by <span className="font-semibold text-neutral-600">Formskin</span>
        </p>
      </div>
    </div>
  );
}
