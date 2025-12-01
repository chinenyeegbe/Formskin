import { useState } from 'react';
import { useLocation, Link } from 'wouter';
import { useSupabaseAuth } from '@/contexts/SupabaseAuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Mail, Chrome, CheckCircle, Sparkles } from 'lucide-react';

export default function Signup() {
  const [, navigate] = useLocation();
  const { signInWithMagicLink, signInWithGoogle } = useSupabaseAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);

  const handleMagicLinkSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      await signInWithMagicLink(email);
      setMagicLinkSent(true);
      toast({ 
        title: 'Check your email', 
        description: 'We sent you a magic link to create your account!' 
      });
    } catch (error: any) {
      toast({ 
        title: 'Error', 
        description: error.message || 'Failed to send magic link',
        variant: 'destructive' 
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (error: any) {
      toast({ 
        title: 'Error', 
        description: error.message || 'Failed to sign up with Google',
        variant: 'destructive' 
      });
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
            Click the link in your email to create your account and sign in.
          </p>
          <Button 
            variant="outline" 
            onClick={() => setMagicLinkSent(false)}
            className="w-full"
            data-testid="button-try-different-email"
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
          <div className="flex items-center justify-center gap-2 mb-4">
            <Sparkles className="w-8 h-8 text-indigo-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Create Your Account</h1>
          <p className="text-gray-600">No password needed - we'll send you a magic link!</p>
        </div>

        <form onSubmit={handleMagicLinkSignup} className="space-y-4">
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
            data-testid="button-send-magic-link"
          >
            {loading ? 'Sending...' : 'Send Magic Link'}
          </Button>
        </form>

        <div className="my-6 flex items-center">
          <div className="flex-grow border-t border-gray-200" />
          <span className="px-4 text-sm text-gray-500">or continue with</span>
          <div className="flex-grow border-t border-gray-200" />
        </div>

        <Button 
          variant="outline" 
          className="w-full" 
          onClick={handleGoogleSignup}
          disabled={loading}
          data-testid="button-google-signup"
        >
          <Chrome className="w-5 h-5 mr-2" />
          Continue with Google
        </Button>

        <p className="mt-6 text-center text-sm text-gray-600">
          Already have an account?{' '}
          <Link href="/login" className="text-indigo-600 hover:underline font-medium" data-testid="link-login">
            Sign in
          </Link>
        </p>
        
        <p className="mt-4 text-center text-sm text-gray-600">
          <Link href="/" className="text-indigo-600 hover:underline">
            Back to home
          </Link>
        </p>

        <p className="mt-6 text-xs text-center text-gray-500">
          By signing up, you agree to our{' '}
          <Link href="/terms" className="text-indigo-600 hover:underline">Terms of Service</Link>
          {' '}and{' '}
          <Link href="/privacy" className="text-indigo-600 hover:underline">Privacy Policy</Link>
        </p>
      </Card>
    </div>
  );
}
