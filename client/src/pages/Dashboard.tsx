import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { supabase } from '@/lib/supabase';
import { Loader2, RefreshCw, ExternalLink, LogOut, Sparkles, GitBranch, Lock, Globe } from 'lucide-react';
import { toast } from 'sonner';
import { ThemeToggle } from '@/components/ThemeToggle';

interface Repository {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  url: string;
  description: string;
  language: string;
  updated_at: string;
}

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f7df1e',
  Python: '#3776ab',
  Rust: '#dea584',
  Go: '#00add8',
  Java: '#ed8b00',
  'C++': '#f34b7d',
  C: '#555555',
  Ruby: '#cc342d',
  Swift: '#ffac45',
  Kotlin: '#7f52ff',
  CSS: '#563d7c',
  HTML: '#e34c26',
  Dart: '#00b4ab',
};

function getLanguageColor(language: string): string {
  return LANGUAGE_COLORS[language] || '#8b949e';
}



function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

export function Dashboard() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const [repos, setRepos] = useState<Repository[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzingRepoId, setAnalyzingRepoId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchRepos = async () => {
    setLoading(true);
    const toastId = toast.loading('Fetching your GitHub repositories…');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.provider_token;

      if (!token) {
        throw new Error('No GitHub token found. Please try logging out and in again.');
      }

      const response = await fetch('http://localhost:5000/api/repos', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error('Failed to fetch repositories');

      const data = await response.json();
      setRepos(data);
      toast.success(`Loaded ${data.length} repositories`, { id: toastId });
    } catch (err: any) {
      toast.error('Failed to load repositories', { id: toastId, description: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = async (repo: Repository) => {
    setAnalyzingRepoId(repo.id);
    const toastId = toast.loading(`Analyzing ${repo.name}…`, {
      description: 'Cloning repo and running Gemini AI review',
    });

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.provider_token;

      const response = await fetch('http://localhost:5000/api/reviews', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          repoFullName: repo.full_name,
          repoId: repo.id,
          ownerId: user?.id,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to analyze repository');
      }

      const data = await response.json();
      toast.success('Review complete!', {
        id: toastId,
        description: `Score: ${data.result?.overall_score ?? '—'}/100`,
      });
      navigate(`/review/${data.reviewId}`);
    } catch (err: any) {
      toast.error('Analysis failed', { id: toastId, description: err.message });
    } finally {
      setAnalyzingRepoId(null);
    }
  };

  useEffect(() => {
    fetchRepos();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success('Signed out successfully');
  };

  const filteredRepos = repos.filter(
    (r) =>
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.description || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-border/50 glass">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ background: 'linear-gradient(135deg, oklch(0.65 0.22 265), oklch(0.60 0.20 240))' }}
            >
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <span className="font-semibold gradient-text">AI Code Review</span>
          </div>

          {/* User section */}
          <div className="flex items-center gap-3">
            <ThemeToggle />
            
            <button
              id="refresh-repos-btn"
              onClick={fetchRepos}
              disabled={loading}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border/50 bg-muted/30 text-muted-foreground transition-all hover:bg-muted hover:text-foreground disabled:cursor-not-allowed"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <div className="flex items-center gap-2.5 rounded-full border border-border/50 bg-muted/20 py-1.5 pl-1.5 pr-3">
              {user?.user_metadata?.avatar_url && (
                <img
                  src={user.user_metadata.avatar_url}
                  className="h-6 w-6 rounded-full ring-1 ring-border"
                  alt="Avatar"
                />
              )}
              <span className="text-xs font-medium text-foreground/80">
                {user?.user_metadata?.full_name || user?.user_metadata?.user_name || user?.email}
              </span>
            </div>

            <button
              id="logout-btn"
              onClick={handleLogout}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-border/40 bg-muted/20 px-3 text-xs font-medium text-muted-foreground transition-all hover:border-destructive/40 hover:text-destructive"
            >
              <LogOut className="h-3 w-3" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* Page title + search */}
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-slide-up">
          <div>
            <h1 className="text-3xl font-bold tracking-tight gradient-text">Your Repositories</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Select a repository to run a Gemini-powered AI code review
            </p>
          </div>
          {repos.length > 0 && (
            <div className="relative">
              <svg className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
              </svg>
              <input
                id="search-repos-input"
                type="text"
                placeholder="Search repositories…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 w-64 rounded-lg border border-border/50 bg-muted/30 pl-8 pr-3 text-xs text-foreground placeholder-muted-foreground outline-none ring-0 transition focus:border-primary/50 focus:ring-1 focus:ring-primary/30"
              />
            </div>
          )}
        </div>

        {/* Loading skeleton */}
        {loading && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="glass-card rounded-2xl p-5 animate-shimmer"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <div className="mb-3 h-8 w-8 rounded-lg bg-muted/40" />
                <div className="mb-2 h-4 w-2/3 rounded bg-muted/40" />
                <div className="h-3 w-full rounded bg-muted/30" />
                <div className="mt-1 h-3 w-4/5 rounded bg-muted/20" />
                <div className="mt-5 h-8 w-full rounded-lg bg-muted/40" />
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && filteredRepos.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/50 py-24 text-center animate-scale-in">
            <GitBranch className="mb-4 h-10 w-10 text-muted-foreground/40" />
            <h3 className="text-lg font-semibold">
              {searchQuery ? 'No matching repositories' : 'No repositories found'}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {searchQuery ? 'Try a different search term.' : 'Ensure you have connected your GitHub account correctly.'}
            </p>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="mt-4 text-xs text-primary hover:underline"
              >
                Clear search
              </button>
            )}
          </div>
        )}

        {/* Repository grid */}
        {!loading && filteredRepos.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 stagger-children">
            {filteredRepos.map((repo) => {
              const isAnalyzing = analyzingRepoId === repo.id;
              const langColor = getLanguageColor(repo.language);

              return (
                <div
                  key={repo.id}
                  id={`repo-card-${repo.id}`}
                  className="group glass-card mesh-bg relative flex flex-col rounded-2xl p-5 transition-all duration-300 hover:border-primary/30 hover:shadow-lg animate-slide-up"
                  style={{ ['--tw-shadow' as any]: '0 8px 32px oklch(0.65 0.22 265 / 0.08)' }}
                >
                  {/* Top row */}
                  <div className="mb-4 flex items-start justify-between">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
                      style={{
                        background: `linear-gradient(135deg, ${langColor}22, ${langColor}11)`,
                        border: `1px solid ${langColor}33`,
                      }}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={langColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
                        <path d="M9 18c-4.51 2-5-2-7-2" />
                      </svg>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {repo.private ? (
                        <span className="flex items-center gap-1 rounded-full border border-border/50 bg-muted/30 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                          <Lock className="h-2.5 w-2.5" /> Private
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 rounded-full border border-border/30 bg-muted/20 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                          <Globe className="h-2.5 w-2.5" /> Public
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Repo name & description */}
                  <h3 className="mb-1.5 font-semibold leading-tight transition-colors group-hover:text-primary line-clamp-1">
                    {repo.name}
                  </h3>
                  <p className="mb-4 flex-1 text-xs leading-relaxed text-muted-foreground line-clamp-2">
                    {repo.description || 'No description provided.'}
                  </p>

                  {/* Meta */}
                  <div className="mb-4 flex items-center justify-between text-[11px] text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: langColor }}
                      />
                      <span>{repo.language || 'Unknown'}</span>
                    </div>
                    <span>Updated {timeAgo(repo.updated_at)}</span>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2">
                    <button
                      id={`analyze-btn-${repo.id}`}
                      className="relative flex flex-1 items-center justify-center gap-2 overflow-hidden rounded-xl px-4 py-2 text-xs font-semibold text-white transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-60 hover:glow-sm"
                      style={{
                        background: isAnalyzing
                          ? 'linear-gradient(135deg, oklch(0.50 0.18 265), oklch(0.45 0.16 240))'
                          : 'linear-gradient(135deg, oklch(0.65 0.22 265), oklch(0.60 0.20 240))',
                      }}
                      disabled={isAnalyzing || analyzingRepoId !== null}
                      onClick={(e) => { e.stopPropagation(); handleAnalyze(repo); }}
                    >
                      {isAnalyzing ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin" />
                          <span>Analyzing…</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3 w-3" />
                          <span>Analyze</span>
                        </>
                      )}
                    </button>

                    <button
                      id={`open-github-btn-${repo.id}`}
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-border/50 bg-muted/30 text-muted-foreground transition-all hover:border-border hover:bg-muted hover:text-foreground"
                      onClick={(e) => { e.stopPropagation(); window.open(repo.url, '_blank'); }}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
