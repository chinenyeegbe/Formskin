import { useEffect } from 'react'
import { useLocation } from 'wouter'
import { useAuth } from '@/contexts/AuthContext'
import { Card, CardContent } from '@/components/ui/card'
import { CheckCircle, Loader2, XCircle } from 'lucide-react'

export function AuthCallback() {
  const [, navigate] = useLocation()
  const { user, session } = useAuth()

  useEffect(() => {
    // Check URL for authentication results
    const urlParams = new URLSearchParams(window.location.search)
    const error = urlParams.get('error')
    const errorDescription = urlParams.get('error_description')

    if (error) {
      console.error('Auth error:', error, errorDescription)
      // Redirect to home after a delay
      const timer = setTimeout(() => navigate('/'), 3000)
      return () => clearTimeout(timer)
    } else if (user && session) {
      console.log('[AuthCallback] User authenticated and session active, redirecting to dashboard');
      // Successfully signed in, redirect to dashboard
      // Ensure we have a valid session before redirecting
      if (user.id) {
        navigate('/dashboard')
      }
    } else {
      // Still processing authentication
      const timer = setTimeout(() => {
        if (!user || !session) {
          // If still no user after timeout, redirect to home
          console.log('[AuthCallback] Auth timeout, redirecting to home');
          navigate('/')
        }
      }, 5000)
      return () => clearTimeout(timer)
    }
  }, [user, session, navigate])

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