import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import Editor, { useMonaco } from '@monaco-editor/react';
import { Loader2, ArrowLeft, AlertTriangle, AlertCircle, Info, CheckCircle2, Sparkles, FileCode2, ChevronDown, ChevronUp, Layout, List } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/components/ThemeContext';
import { ThemeToggle } from '@/components/ThemeToggle';

interface ReviewComment {
  id: number;
  file_path: string;
  line_number: number;
  comment: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  suggested_fix?: string;
}

interface Review {
  id: number;
  overall_score: number;
  ai_summary: string;
  repositories: { repo_name: string };
  review_comments: ReviewComment[];
}

const SEVERITY_CONFIG = {
  critical: { label: 'Critical', icon: AlertCircle, color: 'oklch(0.65 0.23 25)', bg: 'oklch(0.65 0.23 25 / 0.08)', border: 'oklch(0.65 0.23 25 / 0.2)' },
  high:     { label: 'High',     icon: AlertTriangle, color: 'oklch(0.70 0.20 40)',  bg: 'oklch(0.70 0.20 40 / 0.08)',  border: 'oklch(0.70 0.20 40 / 0.2)' },
  medium:   { label: 'Medium',   icon: AlertTriangle, color: 'oklch(0.75 0.18 80)',  bg: 'oklch(0.75 0.18 80 / 0.08)',  border: 'oklch(0.75 0.18 80 / 0.2)' },
  low:      { label: 'Low',      icon: Info,          color: 'oklch(0.65 0.20 200)', bg: 'oklch(0.65 0.20 200 / 0.08)', border: 'oklch(0.65 0.20 200 / 0.2)' },
  info:     { label: 'Info',     icon: CheckCircle2,  color: 'oklch(0.65 0.22 265)', bg: 'oklch(0.65 0.22 265 / 0.08)', border: 'oklch(0.65 0.22 265 / 0.2)' },
};

function ScoreGauge({ score }: { score: number }) {
  const color =
    score >= 80 ? 'oklch(0.70 0.18 150)' :
    score >= 60 ? 'oklch(0.75 0.18 80)' :
    'oklch(0.65 0.23 25)';

  const circumference = 2 * Math.PI * 32;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="relative flex h-16 w-16 items-center justify-center">
      <svg className="-rotate-90" width="70" height="70" viewBox="0 0 80 80">
        <circle cx="40" cy="40" r="32" fill="none" stroke="oklch(0.22 0.02 260)" strokeWidth="4" />
        <circle
          cx="40" cy="40" r="32"
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 1s ease-out', filter: `drop-shadow(0 0 6px ${color}44)` }}
        />
      </svg>
      <div className="absolute text-center">
        <div className="text-lg font-bold tabular-nums leading-none" style={{ color }}>{score}</div>
        <div className="text-[8px] text-muted-foreground font-medium uppercase tracking-tighter">Score</div>
      </div>
    </div>
  );
}

export function ReviewDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [review, setReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [fileLoading, setFileLoading] = useState(false);
  const [activeSeverity, setActiveSeverity] = useState<string | null>(null);
  const [isSummaryExpanded, setIsSummaryExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<'files' | 'issues'>('files');

  const { theme } = useTheme();

  const monaco = useMonaco();
  const editorRef = useRef<any>(null);
  const decorationsRef = useRef<string[]>([]);

  useEffect(() => {
    const fetchReview = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.provider_token;

        const response = await fetch(`http://localhost:5000/api/reviews/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) throw new Error('Failed to fetch review');
        const data = await response.json();
        setReview(data);
        
        if (data.review_comments && data.review_comments.length > 0) {
          const firstFile = data.review_comments[0].file_path;
          setSelectedFile(firstFile);
          fetchFileContent(firstFile, data.repositories.repo_name);
        }
      } catch (err: any) {
        setError(err.message);
        toast.error('Failed to load review', { description: err.message });
      } finally {
        setLoading(false);
      }
    };

    fetchReview();
  }, [id]);

  const fetchFileContent = async (filePath: string, repoName: string) => {
    setFileLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.provider_token;

      const response = await fetch(
        `http://localhost:5000/api/repos/content?repoFullName=${repoName}&path=${filePath}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!response.ok) throw new Error('Failed to fetch file content');
      const data = await response.json();
      setFileContent(data.content);
    } catch (err: any) {
      console.error(err);
      setFileContent(`// Error loading file: ${err.message}\n// Falling back to placeholder\n\nconst error = "Could not load ${filePath}";`);
    } finally {
      setFileLoading(false);
    }
  };

  useEffect(() => {
    if (selectedFile && review) {
      fetchFileContent(selectedFile, review.repositories.repo_name);
    }
  }, [selectedFile]);

  useEffect(() => {
    if (monaco && editorRef.current && selectedFile && review) {
      const fileComments = review.review_comments.filter((c) => c.file_path === selectedFile);
      
      // 1. Set Markers (Squiggles)
      const markers = fileComments.map((c) => ({
        severity: getMonacoSeverity(monaco, c.severity),
        message: c.comment + (c.suggested_fix ? `\n\nSuggested Fix:\n${c.suggested_fix}` : ''),
        startLineNumber: c.line_number,
        startColumn: 1,
        endLineNumber: c.line_number,
        endColumn: 1000,
      }));

      const model = editorRef.current.getModel();
      monaco.editor.setModelMarkers(model, 'ai-review', markers);

      // 2. Set Decorations (Background Highlights / Underlines)
      const newDecorations = fileComments.map((c) => {
        let className = '';
        if (c.severity === 'critical' || c.severity === 'high') className = 'review-highlight-severe';
        else if (c.severity === 'medium') className = 'review-highlight-medium';
        else className = 'review-highlight-low';

        return {
          range: new monaco.Range(c.line_number, 1, c.line_number, 1),
          options: {
            isWholeLine: true,
            className: className,
            marginClassName: className, // Highlight the line number area too
            glyphMarginClassName: className,
            hoverMessage: { value: `**AI Review (${c.severity})**\n\n${c.comment}` }
          }
        };
      });

      decorationsRef.current = editorRef.current.deltaDecorations(
        decorationsRef.current,
        newDecorations
      );
    }
  }, [monaco, selectedFile, review]);

  const getMonacoSeverity = (monacoInstance: any, severity: string) => {
    switch (severity) {
      case 'critical':
      case 'high': return monacoInstance.MarkerSeverity.Error;
      case 'medium': return monacoInstance.MarkerSeverity.Warning;
      case 'low':
      case 'info': return monacoInstance.MarkerSeverity.Info;
      default: return monacoInstance.MarkerSeverity.Warning;
    }
  };

  const getLanguage = (path: string): string => {
    const ext = path.split('.').pop() || '';
    const map: Record<string, string> = {
      ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript',
      py: 'python', rs: 'rust', go: 'go', java: 'java', cpp: 'cpp', c: 'c',
      rb: 'ruby', swift: 'swift', kt: 'kotlin', css: 'css', html: 'html', json: 'json',
      md: 'markdown', yml: 'yaml', yaml: 'yaml',
    };
    return map[ext] || 'plaintext';
  };

  if (loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground animate-pulse">Analyzing review data...</p>
      </div>
    );
  }

  if (error || !review) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 p-8 text-center bg-background">
        <AlertCircle className="h-12 w-12 text-destructive opacity-50" />
        <h2 className="text-xl font-bold">Failed to load review</h2>
        <p className="text-sm text-muted-foreground">{error || 'Review not found'}</p>
        <button onClick={() => navigate('/dashboard')} className="mt-4 rounded-xl glass px-6 py-2 text-sm font-semibold hover:bg-muted transition-colors">
          Back to Dashboard
        </button>
      </div>
    );
  }

  const uniqueFiles = Array.from(new Set(review.review_comments.map((c) => c.file_path)));
  const severityCounts = review.review_comments.reduce((acc, c) => {
    acc[c.severity] = (acc[c.severity] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const fileComments = selectedFile ? review.review_comments.filter((c) => c.file_path === selectedFile) : [];
  const filteredComments = fileComments.filter((c) => !activeSeverity || c.severity === activeSeverity);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
      {/* Top Header */}
      <header className="z-30 border-b border-border/40 glass px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border/50 bg-muted/20 text-muted-foreground transition-all hover:bg-muted hover:text-foreground hover:scale-105 active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight">
                {review.repositories?.repo_name}
              </h1>
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground/60 border border-border/40 rounded px-1.5 py-0.5 bg-muted/10">Review</span>
            </div>
            <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
              <Sparkles className="h-3 w-3 text-primary" /> Gemini AI Analysis
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <ThemeToggle />
          <div className="hidden items-center gap-2 sm:flex">
            {(Object.keys(SEVERITY_CONFIG) as Array<keyof typeof SEVERITY_CONFIG>).filter(k => severityCounts[k]).map((sev) => {
              const cfg = SEVERITY_CONFIG[sev];
              const Icon = cfg.icon;
              const active = activeSeverity === sev;
              return (
                <button
                  key={sev}
                  onClick={() => setActiveSeverity(active ? null : sev)}
                  className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-bold transition-all hover:scale-105 active:scale-95"
                  style={{
                    background: active ? cfg.bg : 'oklch(0.18 0.02 260 / 0.3)',
                    border: `1px solid ${active ? cfg.color + '44' : 'transparent'}`,
                    color: active ? cfg.color : 'oklch(0.55 0.02 260)',
                  }}
                >
                  <Icon className="h-3 w-3" />
                  {cfg.label}
                  <span className="opacity-60 ml-0.5">{severityCounts[sev]}</span>
                </button>
              );
            })}
          </div>
          <div className="h-10 w-px bg-border/40" />
          <ScoreGauge score={review.overall_score} />
        </div>
      </header>

      {/* Global AI Summary - Now horizontal below header */}
      <div className={`z-20 border-b border-border/30 bg-muted/5 transition-all duration-300 overflow-hidden ${isSummaryExpanded ? 'max-h-48' : 'max-h-12'}`}>
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex items-center justify-between h-12">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary/80">
              <Sparkles className="h-3.5 w-3.5" />
              AI Review Summary
            </div>
            <button 
              onClick={() => setIsSummaryExpanded(!isSummaryExpanded)}
              className="p-1.5 rounded-lg hover:bg-muted/50 text-muted-foreground transition-colors"
            >
              {isSummaryExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </div>
          {isSummaryExpanded && (
            <div className="pb-5 animate-slide-up">
              <p className="text-sm leading-relaxed text-muted-foreground/90 max-w-4xl font-medium italic">
                "{review.ai_summary}"
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Main Layout Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* New Improved Sidebar with Tabs */}
        <div className="flex w-80 flex-shrink-0 flex-col overflow-hidden border-r border-border/40 bg-muted/5">
          {/* Sidebar Tabs */}
          <div className="flex border-b border-border/30 p-1 bg-muted/20">
            <button
              onClick={() => setActiveTab('files')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 text-[11px] font-bold uppercase tracking-wider rounded-lg transition-all ${activeTab === 'files' ? 'bg-primary/10 text-primary border border-primary/20 shadow-sm' : 'text-muted-foreground hover:bg-muted/40'}`}
            >
              <Layout className="h-3.5 w-3.5" />
              Files
            </button>
            <button
              onClick={() => setActiveTab('issues')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 text-[11px] font-bold uppercase tracking-wider rounded-lg transition-all ${activeTab === 'issues' ? 'bg-primary/10 text-primary border border-primary/20 shadow-sm' : 'text-muted-foreground hover:bg-muted/40'}`}
            >
              <List className="h-3.5 w-3.5" />
              Issues ({fileComments.length})
            </button>
          </div>

          <div className="flex-1 overflow-hidden flex flex-col">
            {activeTab === 'files' ? (
              <div className="flex-1 overflow-y-auto p-4 space-y-4 animate-scale-in">
                <div>
                  <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground/50 px-1">
                    Affected Files
                  </p>
                  <div className="space-y-1.5">
                    {uniqueFiles.map((file) => {
                      const count = review.review_comments.filter((c) => c.file_path === file).length;
                      const isSelected = selectedFile === file;
                      return (
                        <button
                          key={file}
                          onClick={() => setSelectedFile(file)}
                          className="group w-full rounded-xl p-3 text-left transition-all border border-transparent"
                          style={{
                            background: isSelected ? 'oklch(0.65 0.22 265 / 0.12)' : 'transparent',
                            borderColor: isSelected ? 'oklch(0.65 0.22 265 / 0.25)' : 'transparent',
                          }}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${isSelected ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-muted/30 text-muted-foreground group-hover:bg-muted group-hover:text-foreground'} transition-all`}>
                                <FileCode2 className="h-3.5 w-3.5" />
                              </div>
                              <div className="min-w-0">
                                <p className={`truncate text-xs font-bold ${isSelected ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground'}`}>
                                  {file.split('/').pop()}
                                </p>
                                <p className="truncate text-[9px] text-muted-foreground/60 font-mono mt-0.5">
                                  {file}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`flex-shrink-0 h-5 min-w-[20px] px-1.5 flex items-center justify-center rounded-full text-[10px] font-bold ${isSelected ? 'bg-primary/20 text-primary' : 'bg-muted/40 text-muted-foreground'}`}
                            >
                              {count}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-4 space-y-4 animate-scale-in">
                <div>
                  <div className="flex items-center justify-between mb-3 px-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground/50">
                      File Issues
                    </p>
                    {activeSeverity && (
                      <button onClick={() => setActiveSeverity(null)} className="text-[9px] text-primary hover:underline font-bold">Clear Filter</button>
                    )}
                  </div>
                  
                  {filteredComments.length > 0 ? (
                    <div className="space-y-3">
                      {filteredComments.map((c) => {
                        const cfg = SEVERITY_CONFIG[c.severity];
                        const Icon = cfg.icon;
                        return (
                          <div
                            key={c.id}
                            className="group relative rounded-2xl p-4 transition-all hover:scale-[1.02] border border-transparent shadow-sm"
                            style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
                          >
                            <div className="mb-2.5 flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className="h-6 w-6 rounded-lg flex items-center justify-center" style={{ background: cfg.color + '22' }}>
                                  <Icon className="h-3.5 w-3.5" style={{ color: cfg.color }} />
                                </div>
                                <span className="text-[11px] font-bold uppercase tracking-wide" style={{ color: cfg.color }}>{cfg.label}</span>
                              </div>
                              <span className="text-[10px] font-mono text-muted-foreground/70 bg-muted/20 px-1.5 py-0.5 rounded border border-border/30">Line {c.line_number}</span>
                            </div>
                            
                            <p className="text-xs leading-relaxed text-foreground/90 font-medium mb-3">
                              {c.comment}
                            </p>

                            {c.suggested_fix && (
                              <div className="mt-3">
                                <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/50 mb-1.5 flex items-center gap-1">
                                  <Sparkles className="h-2.5 w-2.5" /> Suggested Fix
                                </p>
                                <div className="relative rounded-xl overflow-hidden border border-border/30 bg-black/30">
                                  <pre className="p-3 text-[10px] font-mono leading-relaxed text-blue-300/90 overflow-x-auto">
                                    {c.suggested_fix}
                                  </pre>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <CheckCircle2 className="h-8 w-8 text-green-500/30 mb-2" />
                      <p className="text-xs font-bold text-muted-foreground/60">No issues found in this file</p>
                      {activeSeverity && <p className="text-[10px] text-muted-foreground/40 mt-1">Try clearing severity filters</p>}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Editor Area */}
        <div className="flex-1 flex flex-col relative bg-background">
          {selectedFile ? (
            <>
              {/* Editor Header / Breadcrumbs */}
              <div className="flex items-center justify-between border-b border-border/30 bg-muted/10 px-6 py-2.5">
                <div className="flex items-center gap-2.5 font-mono text-xs text-muted-foreground">
                  <div className="flex h-5 w-5 items-center justify-center rounded-md bg-muted/40">
                    <FileCode2 className="h-3 w-3" />
                  </div>
                  <span className="opacity-60">src</span>
                  <span className="opacity-30">/</span>
                  <span className="font-bold text-foreground/80">{selectedFile.split('/').pop()}</span>
                  {fileLoading && <Loader2 className="h-3 w-3 animate-spin ml-2 text-primary" />}
                </div>
                <div className="flex items-center gap-4 text-[10px] font-bold text-muted-foreground/40 uppercase tracking-widest">
                  <span className="flex items-center gap-1.5">
                    <div className="h-1.5 w-1.5 rounded-full bg-blue-500/50" /> {getLanguage(selectedFile)}
                  </span>
                  <span>UTF-8</span>
                </div>
              </div>

              <div className="relative flex-1">
                {fileLoading && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/40 backdrop-blur-md">
                    <div className="flex flex-col items-center gap-3">
                      <div className="h-10 w-10 rounded-2xl bg-primary/10 flex items-center justify-center">
                        <Loader2 className="h-5 w-5 animate-spin text-primary" />
                      </div>
                      <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Loading Source…</p>
                    </div>
                  </div>
                )}
                <Editor
                  height="100%"
                  language={getLanguage(selectedFile)}
                  theme={theme === 'dark' ? 'vs-dark' : 'light'}
                  value={fileContent}
                  onMount={(editor) => { editorRef.current = editor; }}
                  options={{
                    readOnly: true,
                    minimap: { enabled: true, side: 'right' },
                    scrollBeyondLastLine: false,
                    padding: { top: 20, bottom: 20 },
                    fontFamily: "'Geist Mono', 'Cascadia Code', Consolas, monospace",
                    fontSize: 14,
                    lineHeight: 24,
                    renderLineHighlight: 'all',
                    smoothScrolling: true,
                    cursorSmoothCaretAnimation: 'on',
                    mouseWheelZoom: true,
                    glyphMargin: true,
                    lineNumbersMinChars: 4,
                    scrollbar: {
                      vertical: 'visible',
                      horizontal: 'visible',
                      verticalScrollbarSize: 8,
                      horizontalScrollbarSize: 8
                    }
                  }}
                />
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 animate-scale-in">
              <div className="h-20 w-20 rounded-3xl bg-muted/20 flex items-center justify-center border border-border/40">
                <FileCode2 className="h-8 w-8 text-muted-foreground/30" />
              </div>
              <div className="text-center">
                <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest">Select a file</p>
                <p className="text-[11px] text-muted-foreground/60 mt-1">Choose a file from the sidebar to start reviewing code</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
