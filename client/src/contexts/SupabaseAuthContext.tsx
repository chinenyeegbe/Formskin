import { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signInWithOtp: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function SupabaseAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);

      if (event === 'SIGNED_IN' && session?.user) {
        // Claim any anonymous forms
        const claimIntent = localStorage.getItem('fyll_pending_form_claim');
        const anonymousFormsStr = localStorage.getItem('fyll_anonymous_forms');

        let formsToClaim: string[] = [];
        if (claimIntent) formsToClaim.push(claimIntent);

        if (anonymousFormsStr) {
          try {
            const parsed = JSON.parse(anonymousFormsStr);
            if (Array.isArray(parsed)) {
              formsToClaim.push(...parsed);
            }
          } catch (e) {
            console.error('Failed to parse anonymous forms array', e);
          }
        }

        formsToClaim = [...new Set(formsToClaim)]; // deduplicate

        if (formsToClaim.length > 0) {
          Promise.all(formsToClaim.map(id =>
            fetch('/api/forms/claim', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ formId: id })
            })
          )).then(() => {
            localStorage.removeItem('fyll_pending_form_claim');
            localStorage.removeItem('fyll_anonymous_forms');
          }).catch(err => {
            console.error('Failed to claim forms after login', err);
          });
        }
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signInWithOtp = async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) throw error;
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };



  return (
    <AuthContext.Provider value={{ user, session, loading, signInWithOtp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useSupabaseAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useSupabaseAuth must be used within a SupabaseAuthProvider');
  }
  return context;
}
