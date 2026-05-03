import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Code2, ArrowRight, Loader2, FileCode, CheckCircle2, AlertCircle } from "lucide-react";
import { loadGithubRepo } from "../lib/githubApi";
import { useEditorStore } from "../store/editorStore";

export default function GithubImportPage() {
  const [url, setUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { setGithubRepo, setGithubFiles } = useEditorStore();

  const handleImport = async (e) => {
    e.preventDefault();
    if (!url.trim() || isLoading) return;

    setIsLoading(true);
    setError("");

    try {
      const data = await loadGithubRepo(url);
      setGithubRepo({ owner: data.owner, repo: data.repo });
      setGithubFiles(data.files);
      // Success! Navigate to editor
      navigate("/editor");
    } catch (err) {
      setError(err.message || "Failed to load repository. Ensure it is public and the URL is correct.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#050b16] text-white overflow-hidden flex flex-col">
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-10%] top-[-10%] h-[40rem] w-[40rem] rounded-full bg-cyan-500/10 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] h-[40rem] w-[40rem] rounded-full bg-emerald-500/10 blur-[120px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(56,189,248,0.05),transparent_50%)]" />
      </div>

      <main className="relative flex-1 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-2xl">
          <div className="mb-12 text-center">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-[2.5rem] bg-slate-900/50 border border-white/10 shadow-2xl backdrop-blur-xl">
              <Code2 className="h-10 w-10 text-white" />
            </div>
            <h1 className="font-['Space_Grotesk'] text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Import from GitHub
            </h1>
            <p className="mt-4 text-lg text-slate-400">
              Paste a public repository URL to start analyzing and editing its files.
            </p>
          </div>

          <div className="rounded-[3rem] border border-white/10 bg-slate-950/40 p-8 shadow-2xl backdrop-blur-2xl sm:p-12">
            <form onSubmit={handleImport} className="space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500 ml-1">
                  Repository URL
                </label>
                <div className="relative group">
                  <input
                    type="text"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://github.com/facebook/react"
                    className="w-full rounded-3xl border border-white/10 bg-slate-900/50 px-6 py-5 text-lg text-white outline-none transition-all focus:border-cyan-400/50 focus:ring-4 focus:ring-cyan-400/10 group-hover:border-white/20"
                    autoFocus
                  />
                  <div className="absolute inset-0 rounded-3xl bg-cyan-400/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-3 rounded-2xl border border-rose-500/20 bg-rose-500/10 px-5 py-4 animate-in fade-in slide-in-from-top-2">
                  <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />
                  <p className="text-sm font-medium text-rose-300">{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || !url.trim()}
                className="group relative flex w-full items-center justify-center gap-3 overflow-hidden rounded-3xl bg-white px-6 py-5 text-lg font-bold text-slate-950 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <span>Loading Repository Structure...</span>
                  </>
                ) : (
                  <>
                    <span>Load Repository</span>
                    <ArrowRight className="h-6 w-6 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-12 grid gap-6 sm:grid-cols-3">
              <div className="flex flex-col items-center text-center p-4 rounded-2xl bg-white/5 border border-white/5">
                <div className="mb-3 rounded-xl bg-cyan-500/10 p-2">
                  <FileCode className="h-5 w-5 text-cyan-400" />
                </div>
                <p className="text-xs font-bold text-slate-300 uppercase tracking-wider">File Explorer</p>
                <p className="mt-1 text-[11px] text-slate-500">Auto-detects project structure</p>
              </div>
              <div className="flex flex-col items-center text-center p-4 rounded-2xl bg-white/5 border border-white/5">
                <div className="mb-3 rounded-xl bg-emerald-500/10 p-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                </div>
                <p className="text-xs font-bold text-slate-300 uppercase tracking-wider">Public Repos</p>
                <p className="mt-1 text-[11px] text-slate-500">No auth required for public</p>
              </div>
              <div className="flex flex-col items-center text-center p-4 rounded-2xl bg-white/5 border border-white/5">
                <div className="mb-3 rounded-xl bg-amber-500/10 p-2">
                  <Code2 className="h-5 w-5 text-amber-400" />
                </div>
                <p className="text-xs font-bold text-slate-300 uppercase tracking-wider">API Ready</p>
                <p className="mt-1 text-[11px] text-slate-500">Direct GitHub REST integration</p>
              </div>
            </div>
          </div>
          
          <button 
            onClick={() => navigate('/dashboard')}
            className="mt-8 mx-auto flex items-center gap-2 text-slate-500 hover:text-white transition-colors text-sm font-medium"
          >
            Cancel and return to dashboard
          </button>
        </div>
      </main>
    </div>
  );
}
