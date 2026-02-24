import { useState } from 'react';
import { useLocation } from 'wouter';
import { useSupabaseAuth } from '@/contexts/SupabaseAuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Mail, Chrome } from 'lucide-react';

export default function Signup() {
  const { signInWithOtp } = useSupabaseAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await signInWithOtp(email);
      setEmailSent(true);
      toast({
        title: 'Check your email',
        description: 'We sent you a magic link to create your account and log in.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to send signup link',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };



  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 px-4">
      <Card className="max-w-md w-full p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Welcome to Fyll</h1>
          <p className="text-gray-600">Enter your email to log in or create an account</p>
        </div>

        <form onSubmit={handleEmailSignup} className="space-y-4">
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
              A magic link has been sent to <strong>{email}</strong>. Please check your inbox and click the link to create your account and log in.
            </div>
          ) : (
            <Button
              type="submit"
              className="w-full"
              disabled={loading}
              data-testid="button-signup"
            >
              {loading ? 'Sending link...' : 'Send Magic Link'}
            </Button>
          )}
        </form>
      </Card>
    </div>
  );
}
