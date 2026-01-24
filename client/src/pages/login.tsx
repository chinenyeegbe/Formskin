import { useState, useEffect } from 'react';
import { useLocation, Link } from 'wouter';
import { useSupabaseAuth } from '@/contexts/SupabaseAuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Mail, CheckCircle, Shield } from 'lucide-react';

export default function Login() {
  const [, navigate] = useLocation();
  const { signInWithMagicLink } = useSupabaseAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);

  useEffect(() => {
    // Capture plan selection from URL and save to localStorage for post-login handling
    const searchParams = new URLSearchParams(window.location.search);
    const plan = searchParams.get('plan');
    const billing = searchParams.get('billing');
    const claimFormId = searchParams.get('claim_form_id');
    if (plan) {
      localStorage.setItem('pendingPlan', plan);
      if (billing) {
        localStorage.setItem('pendingBilling', billing);
      }
    }
    if (claimFormId) {
      localStorage.setItem('pendingClaim', claimFormId);
    }
  }, []);

  const handleMagicLinkLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      console.log('Initiating magic link login...');
      await signInWithMagicLink(email);
      console.log('Magic link login flow completed');
      setMagicLinkSent(true);
      toast({
        title: 'Check your email',
        description: 'We sent you a magic link to sign in!'
      });
    } catch (error: any) {
      console.error('Magic link login failed:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to send magic link',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  if (magicLinkSent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 px-4">
        <Card className="max-w-md w-full p-8 text-center">
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Check Your Email</h1>
          <p className="text-gray-600 mb-6">
            We've sent a magic link to <strong>{email}</strong>.
            Click the link in your email to sign in.
          </p>
          <Button
            variant="outline"
            onClick={() => setMagicLinkSent(false)}
            className="w-full"
          >
            Use a different email
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 px-4">
      <Card className="max-w-md w-full p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Welcome to Fyll</h1>
          <p className="text-gray-600">Sign in with your email — no password needed!</p>
        </div>

        <form onSubmit={handleMagicLinkLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="pl-10"
                required
                data-testid="input-email"
              />
            </div>
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={loading || !email}
            data-testid="button-magic-link"
          >
            {loading ? 'Sending...' : 'Send Magic Link'}
          </Button>
        </form>

        {/* Security Note */}
        <div className="mt-6 p-4 bg-gray-50 rounded-lg">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-gray-900">Passwordless & Secure</p>
              <p className="text-xs text-gray-500 mt-1">
                We use magic links for secure, password-free authentication.
                Your form data stays on Google's servers — we only style what you see.
              </p>
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-gray-600">
          <Link href="/" className="text-indigo-600 hover:underline">
            Back to home
          </Link>
        </p>
      </Card>
    </div>
  );
}
