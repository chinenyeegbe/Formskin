import { useState } from 'react';
import { useLocation } from 'wouter';
import { useSupabaseAuth } from '@/contexts/SupabaseAuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Mail, Chrome } from 'lucide-react';

export default function Login() {
  const [, navigate] = useLocation();
  const { signInWithOtp, signInWithGoogle } = useSupabaseAuth();
  const { toast } = useToast();
  const [emailSent, setEmailSent] = useState(false);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await signInWithOtp(email);
      setEmailSent(true);
      toast({ title: 'Check your email', description: 'We sent you a magic link to log in.' });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to send login link',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to log in with Google',
        variant: 'destructive'
      });
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 px-4">
      <Card className="max-w-md w-full p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Welcome Back</h1>
          <p className="text-gray-600">Log in to access your beautiful forms</p>
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email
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

          {emailSent ? (
            <div className="bg-indigo-50 text-indigo-800 p-4 rounded-md text-sm mb-4">
              A login link has been sent to <strong>{email}</strong>. Please check your inbox and click the link to sign in.
            </div>
          ) : (
            <Button
              type="submit"
              className="w-full"
              disabled={loading}
              data-testid="button-login"
            >
              {loading ? 'Sending link...' : 'Send Magic Link'}
            </Button>
          )}
        </form>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-300"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-white text-gray-500">Or continue with</span>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={handleGoogleLogin}
          disabled={loading}
          data-testid="button-google-login"
        >
          <Chrome className="w-5 h-5 mr-2" />
          Google
        </Button>

        <div className="mt-6 text-center text-sm">
          <span className="text-gray-600">Don't have an account? </span>
          <button
            type="button"
            onClick={() => navigate('/signup')}
            className="text-indigo-600 hover:text-indigo-500 font-medium"
            data-testid="link-signup"
          >
            Sign up
          </button>
        </div>
      </Card>
    </div>
  );
}
