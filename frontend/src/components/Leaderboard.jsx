import { useEffect, useState, useCallback } from "react";
import { Trophy, Users, RefreshCcw, Medal, ChevronUp, ChevronDown } from "lucide-react";
import { fetchLeaderboard } from "../lib/editorApi";

export default function Leaderboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setIsRefreshing(true);
    else setLoading(true);
    
    setError(null);
    try {
      const result = await fetchLeaderboard();
      setData(result);
    } catch (err) {
      setError(err.message || "Failed to load leaderboard");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading && !isRefreshing) {
    return (
      <div className="rounded-[2rem] border border-white/10 bg-white/5 p-8 flex flex-col items-center justify-center min-h-[300px]">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-cyan-400/20 border-t-cyan-400" />
        <p className="mt-4 text-slate-400 font-medium">Calculating rankings...</p>
      </div>
    );
  }

  return (
    <div className="rounded-[2rem] border border-white/10 bg-slate-950/70 p-6 shadow-[0_25px_70px_rgba(2,6,23,0.4)] backdrop-blur-xl">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-amber-400/10 border border-amber-400/20">
            <Trophy className="h-6 w-6 text-amber-400" />
          </div>
          <div>
            <h2 className="font-['Space_Grotesk'] text-2xl font-bold text-white">Leaderboard</h2>
            <p className="text-sm text-slate-400">Ranked by code execution success rate</p>
          </div>
        </div>
        
        <button
          onClick={() => loadData(true)}
          disabled={isRefreshing}
          className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/10 active:scale-95 disabled:opacity-50"
        >
          <RefreshCcw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error ? (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-center">
          <p className="text-rose-300 text-sm">{error}</p>
          <button 
            onClick={() => loadData()} 
            className="mt-2 text-xs font-bold uppercase tracking-widest text-rose-400 hover:text-rose-300"
          >
            Try Again
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {data?.userRank && (
            <div className="mb-6 rounded-2xl bg-gradient-to-r from-cyan-500/10 to-emerald-500/10 border border-cyan-500/20 p-4 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-full bg-cyan-400/20 flex items-center justify-center border border-cyan-400/30">
                  <span className="text-xl font-bold text-cyan-300">#{data.userRank}</span>
                </div>
                <div>
                  <p className="text-xs font-bold text-cyan-400 uppercase tracking-widest">Your Current Rank</p>
                  <p className="text-lg font-bold text-white">Score: {data.currentUserStats?.score || 0}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-emerald-400">{data.currentUserStats?.successRate || 0}%</p>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Success Rate</p>
              </div>
            </div>
          )}

          <div className="overflow-y-auto max-h-[420px] rounded-2xl border border-white/5 bg-white/5 custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-[#0f172a] shadow-md">
                <tr className="border-b border-white/10">
                  <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Rank</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">User</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-center">Score</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-right">Activity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data?.leaderboard?.map((user, index) => (
                  <tr 
                    key={user.userId} 
                    className={`transition hover:bg-white/5 ${user.username === data.currentUserStats?.username ? 'bg-cyan-500/5' : ''}`}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {index === 0 && <Medal className="h-4 w-4 text-yellow-400" />}
                        {index === 1 && <Medal className="h-4 w-4 text-slate-300" />}
                        {index === 2 && <Medal className="h-4 w-4 text-amber-600" />}
                        <span className={`font-bold ${index < 3 ? 'text-white' : 'text-slate-400'}`}>
                          #{index + 1}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold border ${
                          index === 0 ? 'bg-yellow-400/10 border-yellow-400/30 text-yellow-400' :
                          index === 1 ? 'bg-slate-300/10 border-slate-300/30 text-slate-300' :
                          index === 2 ? 'bg-amber-600/10 border-amber-600/30 text-amber-600' :
                          'bg-slate-700/30 border-white/10 text-slate-400'
                        }`}>
                          {user.username.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-semibold text-slate-200">{user.username}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="font-bold text-xl text-cyan-300">{user.score}</span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex flex-col items-end gap-1">
                        <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-tighter">
                          {user.successRate}% Success
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">
                          {user.totalRuns} Runs | {user.errorsFixed} Fixes
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          {data?.leaderboard?.length === 0 && (
            <div className="py-12 text-center">
              <Users className="h-12 w-12 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400">No activity recorded yet. Be the first to run code!</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
