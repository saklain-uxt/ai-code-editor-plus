import React, { useEffect, useState } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import { 
  Code2, 
  AlertCircle, 
  CheckCircle2, 
  ChevronRight,
  Play,
  FileCode,
  Sparkles,
  TrendingUp,
  Activity,
  LogOut,
  Loader2,
  ShieldCheck
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { fetchDashboardStats } from '../lib/dashboardApi';
import Leaderboard from '../components/Leaderboard';

const COLORS = ['#00f2fe', '#f7f7f7', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

const StatCard = ({ title, value, icon: Icon, trend, color, loading }) => (
  <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/50 p-6 shadow-xl backdrop-blur-md transition-all hover:border-white/20">
    <div className={`absolute -right-4 -top-4 h-24 w-24 rounded-full opacity-10 ${color}`} />
    <div className="relative flex items-center justify-between">
      <div>
        <p className="text-sm font-medium text-slate-400 uppercase tracking-wider">{title}</p>
        {loading ? (
          <div className="h-9 w-24 animate-pulse rounded-lg bg-white/5 mt-2" />
        ) : (
          <h3 className="mt-2 text-3xl font-bold text-white">{value}</h3>
        )}
        {trend && !loading && (
          <div className="mt-2 flex items-center gap-1">
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            <span className="text-xs font-medium text-emerald-400">{trend}</span>
          </div>
        )}
      </div>
      <div className={`rounded-2xl p-3 bg-white/5 border border-white/10`}>
        <Icon className={`h-6 w-6 text-white`} />
      </div>
    </div>
  </div>
);

const ActivityItem = ({ title, time, type, status, onClick }) => {
  const Icon = type === 'fix' ? Sparkles : type === 'run' ? Play : FileCode;
  const statusColor = status === 'error' ? 'text-rose-400' : 'text-emerald-400';
  
  return (
    <div 
      onClick={onClick}
      className="flex items-center justify-between rounded-2xl border border-white/5 bg-white/5 p-4 transition-all hover:bg-white/10 cursor-pointer active:scale-[0.98] group"
    >
      <div className="flex items-center gap-4">
        <div className="rounded-xl bg-slate-900 p-2 border border-white/10 group-hover:border-cyan-500/30">
          <Icon className="h-4 w-4 text-cyan-300" />
        </div>
        <div>
          <p className="text-sm font-semibold text-white">{title}</p>
          <div className="flex items-center gap-2 mt-0.5">
             <p className="text-xs text-slate-500">{time}</p>
             <span className={`text-[10px] font-bold uppercase tracking-widest ${statusColor}`}>{status}</span>
          </div>
        </div>
      </div>
      <ChevronRight className="h-4 w-4 text-slate-600 group-hover:text-cyan-400 transition-colors" />
    </div>
  );
};

export default function DashboardPage() {
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);
  const user = useAuthStore((state) => state.user);
  
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    stats: { totalRuns: 0, totalErrors: 0, aiFixes: 0, successRate: '0%' },
    languageData: [],
    errorData: [],
    recentActivity: [],
    aiInsights: {
      mainInsight: "Analyzing your coding patterns...",
      points: ["Gathering data on your projects.", "Checking your recent success rate."]
    }
  });

  useEffect(() => {
    async function loadStats() {
      try {
        const stats = await fetchDashboardStats();
        setData(stats);
      } catch (err) {
        console.error("Failed to load dashboard stats:", err);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="relative min-h-screen bg-[#050b16] text-white overflow-x-hidden">
      {/* Background elements */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-5%] top-[-5%] h-[40rem] w-[40rem] rounded-full bg-cyan-500/10 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-5%] h-[40rem] w-[40rem] rounded-full bg-emerald-500/10 blur-[120px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(56,189,248,0.05),transparent_40%)]" />
      </div>

      <div className="relative mx-auto max-w-[1600px] px-6 py-8">
        {/* Header */}
        <header className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between mb-10">
          <div className="flex items-center gap-5">
            <img src="/logo.png" alt="AI Code Editor Plus" className="h-16 w-16 rounded-[1.5rem] shadow-lg shadow-cyan-500/20" />
            <div>
              <h1 className="text-3xl font-bold tracking-tight font-['Space_Grotesk'] text-white">
                Welcome back, {user?.username || 'Developer'}
              </h1>
              <p className="text-slate-400 mt-1">Here's what's happening in your coding workspace.</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={() => navigate('/editor')}
              className="flex items-center gap-2 rounded-2xl bg-white/5 border border-white/10 px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-white/10"
            >
              <Code2 className="h-4 w-4" />
              Open Editor
            </button>
            <button 
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-2xl bg-rose-500/10 border border-rose-500/20 px-5 py-3 text-sm font-semibold text-rose-300 transition-all hover:bg-rose-500/20"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </header>

        {loading ? (
          <div className="flex h-[60vh] items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-12 w-12 animate-spin text-cyan-400" />
              <p className="text-slate-400 font-medium">Fetching real-time data...</p>
            </div>
          </div>
        ) : (
          <>
            {/* Stats Grid */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-10">
              <StatCard title="Total Code Runs" value={data.stats.totalRuns} icon={Activity} color="bg-cyan-500" loading={loading} />
              <StatCard title="Errors Detected" value={data.stats.totalErrors} icon={AlertCircle} color="bg-rose-500" loading={loading} />
              <StatCard title="AI Fixes" value={data.stats.aiFixes} icon={Sparkles} color="bg-purple-500" loading={loading} />
              <StatCard title="Success Rate" value={data.stats.successRate} icon={CheckCircle2} color="bg-emerald-500" loading={loading} />
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 mb-10">
              {/* Errors Timeline */}
              <div className="lg:col-span-2 rounded-[2.5rem] border border-white/10 bg-slate-950/50 p-8 shadow-xl backdrop-blur-md">
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <h3 className="text-xl font-bold text-white">Error Trends</h3>
                    <p className="text-sm text-slate-500 mt-1">Frequency of issues detected over the last 7 days</p>
                  </div>
                </div>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.errorData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorErrors" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff05" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10}} dy={10} />
                      <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0f172a', borderRadius: '1rem', border: '1px solid #ffffff10', color: '#fff' }}
                        itemStyle={{ color: '#0ea5e9' }}
                      />
                      <Area type="monotone" dataKey="errors" stroke="#0ea5e9" strokeWidth={3} fillOpacity={1} fill="url(#colorErrors)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Language Distribution */}
              <div className="rounded-[2.5rem] border border-white/10 bg-slate-950/50 p-8 shadow-xl backdrop-blur-md">
                <h3 className="text-xl font-bold text-white mb-2">Languages</h3>
                <p className="text-sm text-slate-500 mb-8">Usage distribution by language</p>
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.languageData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={8}
                        dataKey="value"
                      >
                        {data.languageData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="none" />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0f172a', borderRadius: '1rem', border: '1px solid #ffffff10', color: '#fff' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-4 space-y-3">
                  {data.languageData.map((lang, index) => (
                    <div key={lang.name} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-2 rounded-full" style={{backgroundColor: COLORS[index % COLORS.length]}} />
                        <span className="text-sm text-slate-400 capitalize">{lang.name}</span>
                      </div>
                      <span className="text-sm font-bold text-white">{lang.value} uses</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Section */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Recent Activity */}
              <div className="rounded-[2.5rem] border border-white/10 bg-slate-950/50 p-8 shadow-xl backdrop-blur-md">
                <h3 className="text-xl font-bold text-white mb-6">Recent Activity</h3>
                <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                  {data.recentActivity.length > 0 ? (
                    data.recentActivity.map(item => (
                      <ActivityItem 
                        key={item.id} 
                        title={item.title} 
                        time={item.time} 
                        type={item.type} 
                        status={item.status}
                        onClick={() => navigate(`/dashboard/activity/${item.id}`)}
                      />
                    ))
                  ) : (
                    <p className="text-center text-slate-500 py-8 italic text-sm">No recent activity found.</p>
                  )}
                </div>
              </div>

              {/* AI Insights instead of Radar */}
              <div className="rounded-[2.5rem] border border-white/10 bg-slate-950/50 p-8 shadow-xl backdrop-blur-md overflow-hidden relative">
                <div className="absolute right-[-20px] top-[-20px] h-40 w-40 rounded-full bg-purple-500/10 blur-[60px]" />
                <div className="flex items-center gap-3 mb-6">
                  <div className="rounded-xl bg-purple-500/10 p-2 border border-purple-500/20">
                    <Sparkles className="h-5 w-5 text-purple-300" />
                  </div>
                  <h3 className="text-xl font-bold text-white">AI Analysis Insights</h3>
                </div>
                <div className="space-y-4">
                  {data.aiInsights.points.map((point, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-2xl bg-white/5 border border-white/5">
                      <div className="mt-1 h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0" />
                      <p className="text-xs text-slate-400 leading-relaxed">{point}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Actions */}
              <div className="rounded-[2.5rem] border border-white/10 bg-slate-950/50 p-8 shadow-xl backdrop-blur-md">
                <h3 className="text-xl font-bold text-white mb-6">Quick Actions</h3>
                <div className="grid grid-cols-2 gap-4">
                  <button onClick={() => navigate('/editor')} className="flex flex-col items-center justify-center gap-3 rounded-[2rem] border border-white/5 bg-white/5 p-6 transition-all hover:bg-white/10 hover:border-white/20 group">
                    <div className="rounded-2xl bg-cyan-500/10 p-3 transition-transform group-hover:scale-110">
                      <Code2 className="h-6 w-6 text-cyan-300" />
                    </div>
                    <span className="text-sm font-semibold text-slate-300">Open Editor</span>
                  </button>
                  <button onClick={() => navigate('/analyzer')} className="flex flex-col items-center justify-center gap-3 rounded-[2rem] border border-white/5 bg-white/5 p-6 transition-all hover:bg-white/10 hover:border-white/20 group">
                    <div className="rounded-2xl bg-amber-500/10 p-3 transition-transform group-hover:scale-110">
                      <ShieldCheck className="h-6 w-6 text-amber-300" />
                    </div>
                    <span className="text-sm font-semibold text-slate-300">Analyzer</span>
                  </button>
                  <button onClick={() => window.location.reload()} className="flex flex-col items-center justify-center gap-3 rounded-[2rem] border border-white/5 bg-white/5 p-6 transition-all hover:bg-white/10 hover:border-white/20 group">
                    <div className="rounded-2xl bg-emerald-500/10 p-3 transition-transform group-hover:scale-110">
                      <Activity className="h-6 w-6 text-emerald-300" />
                    </div>
                    <span className="text-sm font-semibold text-slate-300">Refresh Data</span>
                  </button>
                  <div className="col-span-2 rounded-[2rem] border border-cyan-400/15 bg-gradient-to-r from-cyan-400/10 via-sky-400/10 to-emerald-400/10 p-5">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                      <div>
                        <p className="text-sm font-semibold text-white">Architecture & Rule Analyzer</p>
                        <p className="mt-1 text-xs leading-6 text-slate-300">
                          Paste code, scan a repo, merge custom rule JSON, and push the generated fix into the editor.
                        </p>
                      </div>
                      <button
                        onClick={() => navigate('/analyzer')}
                        className="rounded-2xl border border-cyan-300/30 bg-cyan-300/15 px-4 py-3 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-300/20"
                      >
                        Open Analyzer
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-10">
              <Leaderboard />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
