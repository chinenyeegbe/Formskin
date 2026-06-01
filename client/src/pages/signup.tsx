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
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="max-w-md w-full p-8 shadow-lg border border-border animate-scale-in">
        <div className="text-center mb-8">
          <img src="/logo.svg" className="w-12 h-12 object-contain mx-auto mb-4" alt="Fyll" />
          <h1 className="text-3xl font-bold text-foreground mb-2">Welcome to Fyll</h1>
          <p className="text-muted-foreground">Enter your email to log in or create an account</p>
        </div>

        <form onSubmit={handleEmailSignup} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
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
            <div className="bg-accent text-accent-foreground border border-primary/15 p-4 rounded-md text-sm mb-4 animate-fade-in">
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
