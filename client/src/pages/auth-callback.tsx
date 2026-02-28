import { useEffect } from 'react'
import { useLocation } from 'wouter'
import { useSupabaseAuth } from '@/contexts/SupabaseAuthContext'
import { Card, CardContent } from '@/components/ui/card'
import { CheckCircle, Loader2, XCircle } from 'lucide-react'

export function AuthCallback() {
  const [, navigate] = useLocation()
  const { user } = useSupabaseAuth()

  useEffect(() => {
    // Check URL hash for authentication results (Supabase uses hash by default)
    const hash = window.location.hash.substring(1)
    const urlParams = new URLSearchParams(hash || window.location.search)
    const error = urlParams.get('error')
    const errorDescription = urlParams.get('error_description')

    if (error) {
      console.error('Auth error:', error, errorDescription)
      // Redirect to signup after a delay
      setTimeout(() => navigate('/signup'), 3000)
    } else if (user) {
      const handlePostAuthRedirect = async () => {
        // Log custom analytics or set user context if needed before redirect
        // The actual form claiming is now handled globally in SupabaseAuthContext listener

        try {
          // Additional initialization steps can run here
        } catch (error) {
          console.error('Error during post-auth processing:', error);
        }

        // Check if user was trying to complete a checkout before signing in
        const checkoutIntent = localStorage.getItem('fyll_checkout_intent');
        if (checkoutIntent) {
          navigate('/pricing?action=checkout');
        } else {
          navigate('/dashboard');
        }
      };

      handlePostAuthRedirect();
    } else {
      // Still processing authentication
      const timeout = setTimeout(() => {
        if (!user) {
          // If still no user after timeout, redirect to signup
          navigate('/signup')
        }
      }, 5000)
      return () => clearTimeout(timeout)
    }
  }, [user, navigate])

  const urlParams = new URLSearchParams(window.location.search)
  const error = urlParams.get('error')
  const errorDescription = urlParams.get('error_description')

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <Card className="w-full max-w-md">
        <CardContent className="p-8 text-center">
          {error ? (
            <div className="space-y-4">
              <XCircle className="w-16 h-16 text-red-500 mx-auto" />
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-2">
                  Authentication Failed
                </h2>
                <p className="text-gray-600 mb-4">
                  {errorDescription || 'There was an error signing you in.'}
                </p>
                <p className="text-sm text-gray-500">
                  Redirecting you back...
                </p>
              </div>
            </div>
          ) : user ? (
            <div className="space-y-4">
              <CheckCircle className="w-16 h-16 text-green-500 mx-auto" />
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-2">
                  Welcome!
                </h2>
                <p className="text-gray-600 mb-4">
                  You've been successfully signed in.
                </p>
                <p className="text-sm text-gray-500">
                  Redirecting you now...
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <Loader2 className="w-16 h-16 text-blue-500 mx-auto animate-spin" />
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-2">
                  Signing you in...
                </h2>
                <p className="text-gray-600">
                  Please wait while we process your authentication.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}