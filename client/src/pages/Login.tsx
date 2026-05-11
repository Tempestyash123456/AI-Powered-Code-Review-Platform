import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';

export function Login() {
  const [isLoading, setIsLoading] = useState(false);

  const handleGithubLogin = async () => {
    setIsLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: {
        redirectTo: `${window.location.origin}/dashboard`
      }
    });

    if (error) {
      toast.error('Authentication failed', { description: error.message });
      setIsLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      {/* Animated background orbs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -left-32 -top-32 h-96 w-96 rounded-full opacity-20 blur-3xl animate-float"
          style={{ background: 'radial-gradient(circle, oklch(0.65 0.22 265), transparent 70%)' }}
        />
        <div
          className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full opacity-15 blur-3xl animate-float"
          style={{ background: 'radial-gradient(circle, oklch(0.60 0.20 240), transparent 70%)', animationDelay: '2s' }}
        />
        <div
          className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-10 blur-3xl"
          style={{ background: 'radial-gradient(circle, oklch(0.70 0.16 200), transparent 70%)' }}
        />
        {/* Grid pattern */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `linear-gradient(oklch(0.65 0.22 265 / 0.04) 1px, transparent 1px), linear-gradient(90deg, oklch(0.65 0.22 265 / 0.04) 1px, transparent 1px)`,
            backgroundSize: '48px 48px',
          }}
        />
      </div>

      {/* Login Card */}
      <div className="relative w-full max-w-md animate-scale-in">
        <div className="glass rounded-2xl p-8 shadow-2xl">
          {/* Logo / Icon */}
          <div className="mb-8 flex flex-col items-center gap-4 text-center">
            <div
              className="flex h-16 w-16 items-center justify-center rounded-2xl animate-pulse-glow"
              style={{
                background: 'linear-gradient(135deg, oklch(0.65 0.22 265), oklch(0.60 0.20 240))',
              }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight gradient-text">AI Code Review</h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Gemini-powered analysis for your GitHub repositories
              </p>
            </div>
          </div>

          {/* Feature list */}
          <div className="mb-8 space-y-2.5 rounded-xl border border-border/50 bg-muted/20 p-4">
            {[
              { icon: '⚡', text: 'Instant AI-powered code analysis' },
              { icon: '🔍', text: 'Security & bug vulnerability detection' },
              { icon: '📊', text: 'Quality scores & actionable insights' },
            ].map(({ icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm text-muted-foreground">
                <span className="text-base">{icon}</span>
                <span>{text}</span>
              </div>
            ))}
          </div>

          {/* GitHub Sign In Button */}
          <button
            id="github-login-btn"
            onClick={handleGithubLogin}
            disabled={isLoading}
            className="group relative w-full overflow-hidden rounded-xl px-6 py-3.5 text-sm font-semibold text-white transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-60"
            style={{
              background: 'linear-gradient(135deg, oklch(0.28 0.03 260), oklch(0.22 0.025 260))',
              border: '1px solid oklch(0.35 0.04 260 / 0.6)',
            }}
          >
            {/* Hover shimmer */}
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 animate-shimmer" />
            
            <div className="relative flex items-center justify-center gap-3">
              {isLoading ? (
                <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                </svg>
              )}
              {isLoading ? 'Connecting...' : 'Continue with GitHub'}
            </div>
          </button>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            By signing in, you agree to allow read access to your repositories.
          </p>
        </div>

        {/* Bottom glow line */}
        <div
          className="mx-auto mt-0 h-px w-3/4"
          style={{ background: 'linear-gradient(90deg, transparent, oklch(0.65 0.22 265 / 0.5), transparent)' }}
        />
      </div>
    </div>
  );
}
