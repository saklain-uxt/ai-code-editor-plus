import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Code2, 
  Download, 
  Sparkles, 
  FileCode, 
  Play, 
  AlertCircle,
  Copy,
  CheckCircle2,
  ChevronRight
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { fetchActivityDetails } from '../lib/dashboardApi';

const ActivityDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(null);

  useEffect(() => {
    async function loadDetails() {
      try {
        const data = await fetchActivityDetails(id);
        setActivity(data);
      } catch (err) {
        console.error("Failed to load activity details:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    loadDetails();
  }, [id]);

  const handleCopy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const downloadResult = () => {
    if (!activity) return;
    
    const doc = new jsPDF();
    const margin = 20;
    let y = 20;

    // Header
    doc.setFontSize(22);
    doc.setTextColor(0, 242, 254); // Cyan
    doc.text("Activity Session Report", margin, y);
    y += 15;

    // Metadata
    doc.setFontSize(12);
    doc.setTextColor(100, 100, 100);
    doc.text(`Filename: ${activity.filename}`, margin, y);
    y += 7;
    doc.text(`Language: ${activity.language}`, margin, y);
    y += 7;
    doc.text(`Timestamp: ${new Date(activity.timestamp).toLocaleString()}`, margin, y);
    y += 15;

    const addSection = (title, content) => {
      if (!content) return;
      if (y > 250) {
        doc.addPage();
        y = 20;
      }
      doc.setFontSize(14);
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "bold");
      doc.text(title, margin, y);
      y += 8;
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(50, 50, 50);
      const splitContent = doc.splitTextToSize(content, 170);
      doc.text(splitContent, margin, y);
      y += (splitContent.length * 5) + 10;
    };

    addSection("AI Summary", activity.summary);
    addSection("Mistakes Identified", activity.mistakes);
    addSection("Logic Breakdown", activity.logicBreakdown);

    const addCodeSection = (title, code) => {
      if (!code) return;
      if (y > 220) {
        doc.addPage();
        y = 20;
      }
      doc.setFontSize(14);
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "bold");
      doc.text(title, margin, y);
      y += 8;

      doc.setFont("courier", "normal");
      doc.setFontSize(8);
      doc.setTextColor(30, 30, 30);
      
      // Draw background for code
      const codeLines = doc.splitTextToSize(code, 170);
      const height = (codeLines.length * 4) + 10;
      
      if (y + height > 280) {
        doc.addPage();
        y = 20;
      }
      
      doc.setFillColor(245, 245, 245);
      doc.rect(margin - 5, y - 5, 180, height, 'F');
      doc.text(codeLines, margin, y);
      y += height + 15;
    };

    addCodeSection("Original Code", activity.originalCode);
    addCodeSection("AI Suggested Fix", activity.fixedCode);

    doc.save(`report_${activity.filename}_${id.substring(0, 6)}.pdf`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 border-4 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin" />
          <p className="text-slate-400 font-medium animate-pulse">Retrieving session data...</p>
        </div>
      </div>
    );
  }

  if (error || !activity) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-[2rem] border border-white/10 bg-slate-900/50 p-8 text-center backdrop-blur-xl">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400">
            <AlertCircle className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Failed to load activity</h1>
          <p className="text-slate-400 mb-8">{error || "The requested activity could not be found."}</p>
          <button 
            onClick={() => navigate('/dashboard')}
            className="w-full rounded-2xl bg-white/5 border border-white/10 px-6 py-4 text-white font-semibold transition hover:bg-white/10 flex items-center justify-center gap-2"
          >
            <ArrowLeft className="h-5 w-5" /> Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const isAnalyze = activity.type === 'analyze';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 selection:bg-cyan-500/30">
      {/* Background Orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] right-[-10%] h-[500px] w-[500px] rounded-full bg-cyan-600/10 blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[-10%] h-[500px] w-[500px] rounded-full bg-indigo-600/10 blur-[120px]" />
      </div>

      <header className="sticky top-0 z-50 border-b border-white/5 bg-slate-950/50 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <button 
              onClick={() => navigate('/dashboard')}
              className="group flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1" />
            </button>
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500">
                <span className="text-cyan-400">Activity Details</span>
                <ChevronRight className="h-3 w-3" />
                <span>{activity.filename}</span>
              </div>
              <h1 className="text-xl font-bold text-white mt-0.5">
                {isAnalyze ? 'Code Analysis Session' : 'Code Execution Run'}
              </h1>
            </div>
          </div>

          <button 
            onClick={downloadResult}
            className="flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-cyan-400 active:scale-95 shadow-lg shadow-cyan-500/20"
          >
            <Download className="h-4 w-4" /> Download Report
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Column: Metadata & Insights */}
          <div className="lg:col-span-1 space-y-6">
            <div className="rounded-[2rem] border border-white/10 bg-slate-900/40 p-8 backdrop-blur-md">
              <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-cyan-400" /> Session Metadata
              </h2>
              <div className="space-y-4">
                <MetaItem label="Filename" value={activity.filename} />
                <MetaItem label="Language" value={activity.language} />
                <MetaItem label="Timestamp" value={new Date(activity.timestamp).toLocaleString()} />
                <MetaItem label="Type" value={activity.type.toUpperCase()} />
                <div className="flex items-center justify-between py-3 border-t border-white/5">
                  <span className="text-sm text-slate-500">Status</span>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-widest ${
                    activity.status === 'success' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                  }`}>
                    {activity.status}
                  </span>
                </div>
              </div>
            </div>

            {isAnalyze && (
              <div className="rounded-[2rem] border border-white/10 bg-slate-900/40 p-8 backdrop-blur-md">
                <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-cyan-400" /> AI Summary
                </h2>
                <div className="space-y-6">
                  <InsightSection title="Overview" content={activity.summary} />
                  <InsightSection title="Mistakes Identified" content={activity.mistakes} color="text-rose-400" />
                  <InsightSection title="Logic Breakdown" content={activity.logicBreakdown} color="text-emerald-400" />
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Code Views */}
          <div className="lg:col-span-2 space-y-8">
            {/* Original Code */}
            <CodeBlock 
              title="Original Code (Read-only)" 
              code={activity.originalCode} 
              language={activity.language}
              icon={<FileCode className="h-5 w-5 text-slate-400" />}
              onCopy={() => handleCopy(activity.originalCode, 'original')}
              isCopied={copied === 'original'}
            />

            {/* Fixed Code (if analysis) */}
            {isAnalyze && activity.fixedCode && (
              <CodeBlock 
                title="AI Suggested Fix" 
                code={activity.fixedCode} 
                language={activity.language}
                icon={<Sparkles className="h-5 w-5 text-cyan-400" />}
                onCopy={() => handleCopy(activity.fixedCode, 'fixed')}
                isCopied={copied === 'fixed'}
                accent="border-cyan-500/20 bg-cyan-500/[0.02]"
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

const MetaItem = ({ label, value }) => (
  <div className="flex items-center justify-between py-3 border-t border-white/5 first:border-0">
    <span className="text-sm text-slate-500">{label}</span>
    <span className="text-sm font-semibold text-slate-200">{value}</span>
  </div>
);

const InsightSection = ({ title, content, color = "text-slate-300" }) => {
  if (!content) return null;
  return (
    <div>
      <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3">{title}</h3>
      <p className={`text-sm leading-relaxed whitespace-pre-wrap ${color}`}>{content}</p>
    </div>
  );
};

const CodeBlock = ({ title, code, language, icon, onCopy, isCopied, accent = "border-white/10" }) => (
  <div className={`rounded-[2rem] border ${accent} bg-slate-900/60 backdrop-blur-md overflow-hidden`}>
    <div className="flex items-center justify-between border-b border-white/5 bg-white/5 px-8 py-5">
      <div className="flex items-center gap-3">
        {icon}
        <h3 className="font-bold text-white">{title}</h3>
      </div>
      <button 
        onClick={onCopy}
        className="flex items-center gap-2 rounded-xl bg-white/5 border border-white/10 px-4 py-2 text-xs font-bold text-slate-400 transition hover:bg-white/10 hover:text-white"
      >
        {isCopied ? (
          <>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            <span className="text-emerald-400">Copied!</span>
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Code</span>
          </>
        )}
      </button>
    </div>
    <div className="p-8">
      <pre className="overflow-x-auto text-sm leading-7 text-slate-300 font-['JetBrains_Mono']">
        <code>{code || '// No code recorded for this session.'}</code>
      </pre>
    </div>
  </div>
);

export default ActivityDetailsPage;
