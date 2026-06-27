import React, { useState, useEffect } from 'react';
import { dashboardAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, BarChart, Bar 
} from 'recharts';
import { 
  Award, Flame, Sparkles, Brain, BookOpen, AlertTriangle, 
  HelpCircle, CheckCircle, ChevronRight, HelpCircle as HelpIcon,
  Target, Zap, Sliders, Activity, FileText, Clock, MessageSquare, BarChart2,
  Lightbulb
} from 'lucide-react';
import GlassCard from '../components/GlassCard';
import QuizModal from '../components/QuizModal';

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quizOpen, setQuizOpen] = useState(false);
  const [revisionPlan, setRevisionPlan] = useState([]);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [selectedNode, setSelectedNode] = useState(null);

  const fetchStats = async () => {
    try {
      const data = await dashboardAPI.getStats();
      setStats(data);
      if (data?.revisionPlan?.length > 0) {
        setRevisionPlan(data.revisionPlan);
      }
    } catch (err) {
      console.error("Failed to load dashboard metrics:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-100px)] bg-dark-900 flex items-center justify-center flex-col gap-4">
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 border-4 border-indigo-500/20 rounded-full"></div>
          <div className="absolute inset-0 border-4 border-t-indigo-500 rounded-full animate-spin"></div>
        </div>
        <p className="text-slate-400 text-xs tracking-widest uppercase animate-pulse">Aggregating Learning Logs...</p>
      </div>
    );
  }

  // Fallback default stats if backend is empty/initializing
  const activeSubject = stats?.subject || user?.profile?.subject || 'Science & Tech';
  const mastery = stats?.masteryLevel || 20;
  const level = stats?.profile?.level || user?.profile?.level || 1;
  const xp = stats?.profile?.xp || user?.profile?.xp || 0;
  const streak = stats?.profile?.streak || user?.profile?.streak || 0;
  
  // XP Progress towards next level (100 XP per level)
  const levelXP = xp % 100;
  const xpRemaining = 100 - levelXP;

  // Telemetry metric badges
  const avgFocus = stats?.avgFocus !== undefined ? stats.avgFocus : 96;
  const peakEngagement = stats?.peakEngagement !== undefined ? stats.peakEngagement : 95;
  const adaptabilityIndex = stats?.adaptabilityIndex !== undefined ? stats.adaptabilityIndex : 88;

  // Compute status text based on focus score
  let focusStatus = "Stable";
  if (avgFocus >= 90) focusStatus = "Optimal";
  else if (avgFocus >= 80) focusStatus = "Stable";
  else if (avgFocus >= 70) focusStatus = "Fluctuating";
  else focusStatus = "Needs Break";

  // Productivity Score calculation
  const productivityScore = Math.min(100, Math.round((avgFocus * 0.4) + (peakEngagement * 0.3) + (Math.min(streak, 30) / 30 * 15) + 15));

  // Destructure new stats
  const totalStudyTimeMinutes = stats?.totalStudyTime || 0;
  const totalInteractions = stats?.aiInteractionCount || 0;
  const aiLearningInsights = stats?.aiLearningInsights || ["Keep learning to generate personalized AI insights!"];
  const dailyStudyHours = stats?.dailyStudyHours || [];

  // Recharts Chart Configs
  const xpChartData = stats?.dailyXPLogs?.map(log => ({
    date: log.date.split('-').slice(1).join('/'), // format YYYY-MM-DD to MM/DD
    xp: log.xp
  })) || [
    { date: '05/17', xp: 20 },
    { date: '05/18', xp: 50 },
    { date: '05/19', xp: 35 },
    { date: '05/20', xp: 75 },
    { date: '05/21', xp: xp }
  ];

  // Chronological telemetry tracker data (last 15 entries)
  const telemetryHistory = stats?.telemetryHistory?.map(log => ({
    time: log.time,
    date: log.date,
    focus: log.focusLevel,
    engagement: log.engagementScore,
    emotion: log.emotion
  })) || [
    { time: '14:00', date: '05/21', focus: 95, engagement: 88, emotion: 'Happy' },
    { time: '14:05', date: '05/21', focus: 92, engagement: 85, emotion: 'Neutral' },
    { time: '14:10', date: '05/21', focus: 85, engagement: 90, emotion: 'Confused' },
    { time: '14:15', date: '05/21', focus: 94, engagement: 95, emotion: 'Focused' },
    { time: '14:20', date: '05/21', focus: 98, engagement: 97, emotion: 'Confident' }
  ];

  const emotionPieData = stats?.emotionDistribution?.filter(e => e.value > 0) || [
    { name: 'Neutral', value: 4 },
    { name: 'Confused', value: 2 },
    { name: 'Frustrated', value: 1 },
    { name: 'Happy', value: 3 },
    { name: 'Confident', value: 2 },
    { name: 'Focused', value: 3 },
    { name: 'Tired', value: 1 }
  ];

  // Emotion Colors Map
  const EMOTION_COLORS = {
    Neutral: '#94a3b8',    // Slate
    Confused: '#fbbf24',   // Amber
    Frustrated: '#f87171',  // Red
    Happy: '#4ade80',      // Green
    Confident: '#06b6d4',   // Cyan
    Sad: '#3b82f6',        // Blue
    Angry: '#ec4899',      // Pink/Magenta
    Tired: '#8b5cf6',      // Purple/Violet
    Focused: '#14b8a6'     // Teal
  };

  // Generate Personalized Study Recommendations
  const weakTopics = stats?.weakTopics || [];
  const strongTopics = stats?.strongTopics || [];
  
  const recommendations = [];
  if (weakTopics.length > 0) {
    weakTopics.slice(0, 3).forEach(topic => {
      recommendations.push({
        topic,
        action: `Review basic analogies and slow-explanations under Sentira AI's guidance.`,
        type: 'weak'
      });
      recommendations.push({
        topic,
        action: `Take custom AI interactive checkup quiz to evaluate understanding.`,
        type: 'quiz'
      });
    });
  } else {
    recommendations.push({
      topic: activeSubject,
      action: `Initiate a new dialogue conversation to cover more advanced structures.`,
      type: 'new'
    });
  }

  const onQuizComplete = (quizResponse) => {
    // Refresh stats from server automatically
    fetchStats();
  };

  const handleGenerateRevisionPlan = async () => {
    setGeneratingPlan(true);
    try {
      const data = await dashboardAPI.getRevisionPlan();
      if (data?.plan) {
        setRevisionPlan(data.plan);
      }
    } catch (err) {
      console.error('Failed to generate revision plan:', err);
    } finally {
      setGeneratingPlan(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 flex flex-col gap-6">
      
      {/* Upper overview summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        
        {/* Profile / Level card */}
        <GlassCard className="md:col-span-2 flex items-center gap-5 border border-white/10 p-6 relative">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
            <Award className="w-9 h-9 text-white animate-pulse" />
          </div>
          <div className="flex-1 flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Active Level</span>
            <h2 className="text-2xl font-black text-white">Level {level} Student</h2>
            <div className="flex items-center justify-between text-xs text-slate-400 mt-2 font-medium">
              <span>{xp} total XP</span>
              <span className="text-indigo-400 font-extrabold">{xpRemaining} XP to Lvl {level + 1}</span>
            </div>
            <div className="h-2 bg-slate-950/60 rounded-full overflow-hidden border border-white/5 p-0.5 mt-1">
              <div 
                className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-1000 shadow-sm"
                style={{ width: `${levelXP}%` }}
              ></div>
            </div>
          </div>
        </GlassCard>

        {/* Streak card */}
        <GlassCard className="flex items-center gap-4 border border-white/10 p-6">
          <div className="w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center shadow-lg shadow-orange-500/5 shrink-0">
            <Flame className="w-6 h-6 text-orange-400 animate-bounce" />
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Active Streak</span>
            <h2 className="text-xl font-black text-white">{streak} Day{streak !== 1 ? 's' : ''}</h2>
            <span className="text-xs text-orange-400 font-medium">Keep talking daily!</span>
          </div>
        </GlassCard>

        {/* Mastery card */}
        <GlassCard className="flex items-center gap-4 border border-white/10 p-6">
          <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shadow-lg shadow-indigo-500/5 shrink-0">
            <Brain className="w-6 h-6 text-indigo-400" />
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Active Mastery</span>
            <h2 className="text-xl font-black text-white">{mastery}%</h2>
            <span className="text-xs text-indigo-400 font-medium">Under {activeSubject.split(' ')[0]}</span>
          </div>
        </GlassCard>

      </div>

      {/* Dynamic Telemetry Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Average Focus Card */}
        <GlassCard className="flex items-center gap-4 border border-white/10 p-6 relative overflow-hidden group hover:border-cyan-500/30 transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 rounded-full blur-2xl group-hover:bg-cyan-500/10 transition-all"></div>
          <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center shadow-lg shadow-cyan-500/5 shrink-0">
            <Target className="w-6 h-6 text-cyan-400 animate-pulse" />
          </div>
          <div className="flex flex-col flex-1">
            <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Average Focus Index</span>
            <div className="flex items-baseline gap-2 mt-1">
              <h2 className="text-xl font-black text-white">{avgFocus}%</h2>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                avgFocus >= 90 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                avgFocus >= 80 ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' :
                'bg-amber-500/10 text-amber-400 border border-amber-500/20'
              }`}>
                {focusStatus}
              </span>
            </div>
            <span className="text-xs text-cyan-400 mt-1 font-light">Calculated via canvas CV gaze tracking</span>
          </div>
        </GlassCard>

        {/* Peak Engagement Card */}
        <GlassCard className="flex items-center gap-4 border border-white/10 p-6 relative overflow-hidden group hover:border-pink-500/30 transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-pink-500/5 rounded-full blur-2xl group-hover:bg-pink-500/10 transition-all"></div>
          <div className="w-12 h-12 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center shadow-lg shadow-pink-500/5 shrink-0">
            <Zap className="w-6 h-6 text-pink-400" />
          </div>
          <div className="flex flex-col flex-1">
            <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Peak Engagement Rating</span>
            <h2 className="text-xl font-black text-white mt-1">{peakEngagement}%</h2>
            <span className="text-xs text-pink-400 mt-1 font-light">Based on active speech, micro-expressions & tasks</span>
          </div>
        </GlassCard>

        {/* Tutor Adaptability Card */}
        <GlassCard className="flex items-center gap-4 border border-white/10 p-6 relative overflow-hidden group hover:border-purple-500/30 transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full blur-2xl group-hover:bg-purple-500/10 transition-all"></div>
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shadow-lg shadow-purple-500/5 shrink-0">
            <Sliders className="w-6 h-6 text-purple-400" />
          </div>
          <div className="flex flex-col flex-1">
            <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Tutor Adaptability Index</span>
            <h2 className="text-xl font-black text-white mt-1">{adaptabilityIndex}%</h2>
            <span className="text-xs text-purple-400 mt-1 font-light">Sentira AI's empathetic pedagogic shift frequency</span>
          </div>
        </GlassCard>

      </div>

      {/* NEW: Core Analytics & Study Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Total Study Time */}
        <GlassCard className="flex flex-col gap-3 border border-white/10 p-5 relative overflow-hidden hologram-card">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Clock className="w-5 h-5 animate-pulse" />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Total Study Time</span>
              <h2 className="text-2xl font-black text-white">{Math.floor(totalStudyTimeMinutes / 60)}h {totalStudyTimeMinutes % 60}m</h2>
            </div>
          </div>
        </GlassCard>

        {/* AI Interactions */}
        <GlassCard className="flex flex-col gap-3 border border-white/10 p-5 relative overflow-hidden hologram-card">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">AI Interactions</span>
              <h2 className="text-2xl font-black text-white">{totalInteractions}</h2>
            </div>
          </div>
        </GlassCard>

        {/* Productivity Score */}
        <GlassCard className="flex items-center justify-between gap-3 border border-indigo-500/30 p-5 relative overflow-hidden shadow-[0_0_30px_rgba(99,102,241,0.15)] group">
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/5 to-purple-500/5"></div>
          <div className="flex flex-col z-10">
            <span className="text-[10px] font-bold text-indigo-300 tracking-wider uppercase flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" /> Productivity Score
            </span>
            <h2 className="text-3xl font-black text-white mt-1">{productivityScore}</h2>
            <span className="text-xs text-indigo-400 font-medium mt-1">Excellent consistency</span>
          </div>
          <div className="relative w-16 h-16 z-10">
            <svg className="w-full h-full transform -rotate-90">
              <circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="6" fill="transparent" className="text-slate-800" />
              <circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="6" fill="transparent" 
                strokeDasharray="175.9" strokeDashoffset={175.9 - (175.9 * productivityScore) / 100}
                className="text-indigo-500 drop-shadow-[0_0_8px_rgba(99,102,241,0.8)] transition-all duration-1000" 
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-indigo-300">
              {productivityScore}%
            </div>
          </div>
        </GlassCard>

      </div>

      {/* NEW: AI Learning Insights & Daily Hours */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* AI Learning Insights (Glowing Cards) */}
        <div className="lg:col-span-1 flex flex-col gap-4">
          <h3 className="font-extrabold text-sm text-slate-200 tracking-wider uppercase flex items-center gap-2">
            <Brain className="w-4 h-4 text-purple-400" /> AI Learning Insights
          </h3>
          <div className="flex flex-col gap-3">
            {aiLearningInsights.map((insight, idx) => (
              <GlassCard key={idx} className="p-4 border border-white/5 border-l-2 border-l-purple-500 bg-slate-900/40 relative overflow-hidden group hover:bg-slate-800/60 transition-all">
                <div className="absolute top-0 right-0 w-16 h-16 bg-purple-500/10 rounded-full blur-xl group-hover:bg-purple-500/20 transition-all"></div>
                <div className="flex items-start gap-3 relative z-10">
                  <Sparkles className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-300 leading-relaxed">{insight}</p>
                </div>
              </GlassCard>
            ))}
          </div>
        </div>

        {/* Daily Study Hours Bar Chart */}
        <GlassCard className="lg:col-span-2 flex flex-col gap-4 border border-white/10 h-[280px]">
          <div>
            <h3 className="font-extrabold text-sm text-slate-200 tracking-wider uppercase flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-emerald-400" /> Daily Study Hours
            </h3>
            <p className="text-[10px] text-slate-400 font-light mt-0.5">Time logged interacting with Sentira AI</p>
          </div>
          <div className="flex-1 w-full text-xs">
            {dailyStudyHours.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyStudyHours} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" vertical={false} />
                  <XAxis dataKey="date" stroke="rgba(255,255,255,0.4)" tickFormatter={val => val.split('-').slice(1).join('/')} />
                  <YAxis stroke="rgba(255,255,255,0.4)" />
                  <Tooltip 
                    contentStyle={{ background: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                    labelStyle={{ color: '#34d399', fontWeight: 'bold' }}
                    cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                  />
                  <Bar dataKey="hours" fill="#34d399" radius={[4, 4, 0, 0]} barSize={30}>
                    {dailyStudyHours.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.hours > 2 ? '#34d399' : '#10b981'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
               <div className="flex items-center justify-center h-full text-xs text-slate-500 italic">No study hours recorded yet.</div>
            )}
          </div>
        </GlassCard>

      </div>

      {/* Main Charts & Analytics Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Timeline Area progress chart */}
        <GlassCard className="lg:col-span-2 flex flex-col gap-4 border border-white/10 h-[320px]">
          <div>
            <h3 className="font-extrabold text-sm text-slate-200 tracking-wider uppercase">XP ACQUISITION CURVE</h3>
            <p className="text-[10px] text-slate-400 font-light mt-0.5">Tracking daily study engagement points gained</p>
          </div>
          <div className="flex-1 w-full text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={xpChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorXp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                <XAxis dataKey="date" stroke="rgba(255,255,255,0.4)" />
                <YAxis stroke="rgba(255,255,255,0.4)" />
                <Tooltip 
                  contentStyle={{ background: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                  labelStyle={{ color: '#818cf8', fontWeight: 'bold' }}
                />
                <Area type="monotone" dataKey="xp" stroke="#6366f1" strokeWidth={2.5} fillOpacity={1} fill="url(#colorXp)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        {/* Emotion Distribution Pie chart */}
        <GlassCard className="flex flex-col gap-4 border border-white/10 h-[320px]">
          <div>
            <h3 className="font-extrabold text-sm text-slate-200 tracking-wider uppercase">EMOTIONAL SPECTRUM LOGS</h3>
            <p className="text-[10px] text-slate-400 font-light mt-0.5">Total registered speech emotional states</p>
          </div>
          <div className="flex-1 flex items-center justify-center relative text-xs">
            {emotionPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={emotionPieData}
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {emotionPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={EMOTION_COLORS[entry.name] || '#94a3b8'} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ background: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', color: 'white' }}
                  />
                  <Legend 
                    verticalAlign="bottom" 
                    height={36} 
                    iconType="circle"
                    iconSize={8}
                    formatter={(value) => <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center text-slate-500 font-light py-10 flex flex-col items-center gap-2">
                <HelpIcon className="w-8 h-8 text-slate-600 animate-pulse" />
                <p className="text-xs">No emotion logs found yet. Speak in tutoring mode to generate speech logs!</p>
              </div>
            )}
          </div>
        </GlassCard>

      </div>

      {/* Telemetry Charts: Focus & Engagement Trends */}
      <div className="grid grid-cols-1 gap-6">
        <GlassCard className="flex flex-col gap-4 border border-white/10 h-[340px] relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-white/5 pb-2.5">
            <div>
              <h3 className="font-extrabold text-sm text-indigo-300 tracking-wider uppercase flex items-center gap-2">
                <Activity className="w-4.5 h-4.5 text-cyan-400 animate-pulse" />
                <span>REAL-TIME COGNITIVE TELEMETRY TRACKER</span>
              </h3>
              <p className="text-[10px] text-slate-400 font-light mt-0.5">Focus levels, visual engagement scores, and emotion shifts tracked per conversational session turn</p>
            </div>
            {/* Legend indicators */}
            <div className="flex items-center gap-4 text-xs font-semibold">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.5)]"></span>
                <span className="text-slate-300">Focus Index</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-pink-400 shadow-[0_0_8px_rgba(244,114,182,0.5)]"></span>
                <span className="text-slate-300">Engagement Score</span>
              </div>
            </div>
          </div>

          <div className="flex-1 w-full text-xs">
            {telemetryHistory.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={telemetryHistory} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorFocus" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#22d3ee" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorEngagement" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f472b6" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#f472b6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                  <XAxis 
                    dataKey="time" 
                    stroke="rgba(255,255,255,0.4)" 
                  />
                  <YAxis domain={[0, 100]} stroke="rgba(255,255,255,0.4)" />
                  <Tooltip 
                    contentStyle={{ background: 'rgba(15, 23, 42, 0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="p-3 bg-slate-900/95 border border-white/10 rounded-xl flex flex-col gap-1.5 shadow-xl backdrop-blur-md">
                            <p className="text-[10px] text-indigo-400 font-extrabold tracking-wider">{data.date} @ {data.time}</p>
                            <div className="flex items-center justify-between gap-4 text-xs">
                              <span className="text-slate-300 font-medium">Focus Index:</span>
                              <span className="text-cyan-400 font-black">{data.focus}%</span>
                            </div>
                            <div className="flex items-center justify-between gap-4 text-xs">
                              <span className="text-slate-300 font-medium">Engagement Score:</span>
                              <span className="text-pink-400 font-black">{data.engagement}%</span>
                            </div>
                            {data.emotion && (
                              <div className="flex items-center justify-between gap-4 text-xs border-t border-white/5 pt-1 mt-0.5">
                                <span className="text-slate-300 font-medium">Detected State:</span>
                                <span className="font-extrabold uppercase tracking-wider text-[9px] px-1.5 py-0.5 rounded" style={{
                                  backgroundColor: `${EMOTION_COLORS[data.emotion]}20`,
                                  color: EMOTION_COLORS[data.emotion],
                                  border: `1px solid ${EMOTION_COLORS[data.emotion]}40`
                                }}>
                                  {data.emotion}
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area type="monotone" dataKey="focus" stroke="#22d3ee" strokeWidth={2} fillOpacity={1} fill="url(#colorFocus)" />
                  <Area type="monotone" dataKey="engagement" stroke="#f472b6" strokeWidth={2} fillOpacity={1} fill="url(#colorEngagement)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center text-slate-500 font-light py-10 flex flex-col items-center gap-2 h-full justify-center">
                <Activity className="w-8 h-8 text-slate-600 animate-pulse" />
                <p className="text-xs">No cognitive telemetry logs recorded yet. Use the AI Tutor page with your webcam enabled to build history!</p>
              </div>
            )}
          </div>
        </GlassCard>
      </div>

      {/* Subject Mastery Skill Tree Section */}
      <GlassCard className="border border-cyan-500/20 p-6 flex flex-col gap-5 relative overflow-hidden group shadow-[0_0_30px_rgba(6,182,212,0.08)]">
        <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/5 via-indigo-500/5 to-purple-500/5"></div>
        
        <style>{`
          @keyframes dash {
            to {
              stroke-dashoffset: -160;
            }
          }
          .animate-dash {
            animation: dash 3s linear infinite;
          }
        `}</style>
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/5 pb-4 z-10">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-cyan-400 animate-pulse" />
            <h3 className="font-extrabold text-sm text-slate-200 tracking-wider uppercase font-sans">
              Cybernetic Subject Mastery Skill Tree
            </h3>
          </div>
          <span className="text-[9px] font-black uppercase bg-cyan-500/10 border border-cyan-500/20 px-2 py-0.5 rounded text-cyan-300 tracking-widest font-mono animate-pulse">
            Active Core: {activeSubject}
          </span>
        </div>

        {/* Tree container */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center z-10">
          
          {/* SVG Tree Viewport */}
          <div className="lg:col-span-2 relative h-[300px] bg-slate-950/40 border border-white/5 rounded-2xl flex items-center justify-center overflow-hidden">
            
            <svg className="absolute inset-0 w-full h-full" viewBox="0 0 600 300">
              <defs>
                <filter id="neon-glow" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <linearGradient id="cyan-to-indigo" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#06b6d4" />
                  <stop offset="100%" stopColor="#6366f1" />
                </linearGradient>
              </defs>

              {/* Branch Lines from Central node (300, 150) to leaves */}
              {/* Leaf 1: Core Fundamentals (150, 70) */}
              <path d="M 300 150 L 150 70" stroke="url(#cyan-to-indigo)" strokeWidth="2" filter="url(#neon-glow)" fill="transparent" opacity="0.6" />
              <path d="M 300 150 L 150 70" stroke="#22d3ee" strokeWidth="2.5" strokeDasharray="10 150" strokeDashoffset="0" fill="transparent" className="animate-dash" />

              {/* Leaf 2: Application Engineering (450, 70) */}
              <path d="M 300 150 L 450 70" stroke="url(#cyan-to-indigo)" strokeWidth="2" filter="url(#neon-glow)" fill="transparent" opacity="0.6" />
              <path d="M 300 150 L 450 70" stroke="#22d3ee" strokeWidth="2.5" strokeDasharray="10 150" strokeDashoffset="0" fill="transparent" className="animate-dash" style={{ animationDelay: '0.5s' }} />

              {/* Leaf 3: Cognitive Logic (100, 210) */}
              <path d="M 300 150 L 100 210" stroke="url(#cyan-to-indigo)" strokeWidth="2" filter="url(#neon-glow)" fill="transparent" opacity="0.6" />
              <path d="M 300 150 L 100 210" stroke="#818cf8" strokeWidth="2.5" strokeDasharray="10 150" strokeDashoffset="0" fill="transparent" className="animate-dash" style={{ animationDelay: '1s' }} />

              {/* Leaf 4: Data Frameworks (500, 210) */}
              <path d="M 300 150 L 500 210" stroke="url(#cyan-to-indigo)" strokeWidth="2" filter="url(#neon-glow)" fill="transparent" opacity="0.6" />
              <path d="M 300 150 L 500 210" stroke="#818cf8" strokeWidth="2.5" strokeDasharray="10 150" strokeDashoffset="0" fill="transparent" className="animate-dash" style={{ animationDelay: '1.5s' }} />

              {/* Leaf 5: Empathetic Dialogue (300, 250) */}
              <path d="M 300 150 L 300 250" stroke="url(#cyan-to-indigo)" strokeWidth="2" filter="url(#neon-glow)" fill="transparent" opacity="0.6" />
              <path d="M 300 150 L 300 250" stroke="#a78bfa" strokeWidth="2.5" strokeDasharray="10 100" strokeDashoffset="0" fill="transparent" className="animate-dash" style={{ animationDelay: '2s' }} />
            </svg>

            {/* Interactive HTML Node overlays positioned precisely over coordinates */}
            {/* Core Node: (300, 150) */}
            <div 
              onClick={() => setSelectedNode({ name: 'Empathetic Learning Matrix', desc: 'The base neuro-network sync linking biometrics with study modules.', mastery: mastery })}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 left-[50%] top-[50%] cursor-pointer group/node"
            >
              <div className="w-14 h-14 rounded-full bg-slate-900 border-2 border-cyan-400 flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.5)] group-hover/node:scale-110 transition-all duration-300 relative">
                <Brain className="w-6 h-6 text-cyan-300" />
                <span className="absolute -bottom-6 whitespace-nowrap text-[8.5px] font-black uppercase text-cyan-400 tracking-wider">CORE CORE</span>
              </div>
            </div>

            {/* Leaf 1: Core Fundamentals (150, 70) */}
            <div 
              onClick={() => setSelectedNode({ name: 'Core Fundamentals', desc: 'First principles, formulas, and fundamental vocabulary.', mastery: 90 })}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 left-[25%] top-[23%] cursor-pointer group/node"
            >
              <div className="w-9 h-9 rounded-full bg-slate-900 border border-emerald-400 flex items-center justify-center shadow-[0_0_10px_rgba(52,211,153,0.3)] group-hover/node:scale-110 transition-all duration-300">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
              </div>
              <span className="absolute left-10 -translate-y-1/2 top-1/2 whitespace-nowrap text-[8px] font-bold uppercase text-slate-300 tracking-wider hidden sm:inline">Fundamentals (90%)</span>
            </div>

            {/* Leaf 2: Application Engineering (450, 70) */}
            <div 
              onClick={() => setSelectedNode({ name: 'Application Engineering', desc: 'Applied calculations, problem solving, and practice drills.', mastery: 75 })}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 left-[75%] top-[23%] cursor-pointer group/node"
            >
              <div className="w-9 h-9 rounded-full bg-slate-900 border border-cyan-400 flex items-center justify-center shadow-[0_0_10px_rgba(34,211,238,0.3)] group-hover/node:scale-110 transition-all duration-300">
                <Target className="w-4 h-4 text-cyan-400" />
              </div>
              <span className="absolute right-10 -translate-y-1/2 top-1/2 whitespace-nowrap text-[8px] font-bold uppercase text-slate-300 tracking-wider hidden sm:inline">Application (75%)</span>
            </div>

            {/* Leaf 3: Cognitive Logic (100, 210) */}
            <div 
              onClick={() => setSelectedNode({ name: 'Cognitive Logic', desc: 'Conceptual analogies, relational parsing, and syllabus structures.', mastery: 60 })}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 left-[16.6%] top-[70%] cursor-pointer group/node"
            >
              <div className="w-9 h-9 rounded-full bg-slate-900 border border-indigo-400 flex items-center justify-center shadow-[0_0_10px_rgba(99,102,241,0.3)] group-hover/node:scale-110 transition-all duration-300">
                <Zap className="w-4 h-4 text-indigo-400" />
              </div>
              <span className="absolute left-10 -translate-y-1/2 top-1/2 whitespace-nowrap text-[8px] font-bold uppercase text-slate-300 tracking-wider hidden sm:inline">Logic (60%)</span>
            </div>

            {/* Leaf 4: Data Frameworks (500, 210) */}
            <div 
              onClick={() => setSelectedNode({ name: 'Data Frameworks', desc: 'Structured retention metrics, memory curves, and document indices.', mastery: 45 })}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 left-[83.3%] top-[70%] cursor-pointer group/node"
            >
              <div className="w-9 h-9 rounded-full bg-slate-900 border border-purple-400 flex items-center justify-center shadow-[0_0_10px_rgba(167,139,250,0.3)] group-hover/node:scale-110 transition-all duration-300">
                <FileText className="w-4 h-4 text-purple-400" />
              </div>
              <span className="absolute right-10 -translate-y-1/2 top-1/2 whitespace-nowrap text-[8px] font-bold uppercase text-slate-300 tracking-wider hidden sm:inline">Frameworks (45%)</span>
            </div>

            {/* Leaf 5: Empathetic Dialogue (300, 250) */}
            <div 
              onClick={() => setSelectedNode({ name: 'Empathetic Dialogue', desc: 'Conversation milestones, speech rates, and stress-reassurance pacing.', mastery: stats?.masteryLevel || 20 })}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 left-[50%] top-[83.3%] cursor-pointer group/node"
            >
              <div className="w-9 h-9 rounded-full bg-slate-900 border border-pink-400 flex items-center justify-center shadow-[0_0_10px_rgba(244,114,182,0.3)] group-hover/node:scale-110 transition-all duration-300">
                <Sparkles className="w-4 h-4 text-pink-400" />
              </div>
              <span className="absolute top-10 -translate-x-1/2 left-1/2 whitespace-nowrap text-[8px] font-bold uppercase text-slate-300 tracking-wider hidden sm:inline">Empathetic ({stats?.masteryLevel || 20}%)</span>
            </div>

          </div>

          {/* Details Column */}
          <div className="flex flex-col gap-4 h-full justify-center">
            {selectedNode ? (
              <div className="bg-slate-950/40 border border-cyan-500/20 rounded-2xl p-5 shadow-lg flex flex-col gap-3 relative overflow-hidden animate-fade-in">
                <div className="absolute top-0 right-0 w-20 h-20 bg-cyan-500/5 rounded-full blur-xl"></div>
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <h4 className="text-xs font-black uppercase text-cyan-400 tracking-widest">{selectedNode.name}</h4>
                  <span className="text-xs font-black text-white">{selectedNode.mastery}%</span>
                </div>
                <p className="text-[11.5px] font-light leading-relaxed text-slate-300">
                  {selectedNode.desc}
                </p>
                <div className="h-1.5 bg-slate-950 rounded-full overflow-hidden border border-white/5 p-0.5 mt-1">
                  <div className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 rounded-full transition-all duration-700" style={{ width: `${selectedNode.mastery}%` }}></div>
                </div>
                <span className="text-[8.5px] font-bold text-slate-400 font-mono flex items-center gap-1 mt-1 uppercase">
                  <Lightbulb className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>Tip: Revise weak concepts in Tutor mode to level up this node.</span>
                </span>
              </div>
            ) : (
              <div className="bg-slate-950/20 border border-white/5 border-dashed rounded-2xl p-6 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
                <Brain className="w-10 h-10 text-slate-600 animate-pulse" />
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Node Inspector Ready</h4>
                <p className="text-[10px] font-light leading-relaxed text-slate-400/80">
                  Click any glowing holographic node on the cybernetic skill tree to inspect metrics and coaching tips.
                </p>
              </div>
            )}
          </div>

        </div>
      </GlassCard>

      {/* Weak Topics & Personalized Recommendations Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Topics Tracking */}
        <GlassCard className="flex flex-col gap-4 border border-white/10 min-h-[300px]">
          <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
            <div className="flex items-center gap-2 text-indigo-300 font-bold text-sm tracking-wide">
              <BookOpen className="w-4.5 h-4.5 text-indigo-400" />
              <span>COGNITIVE TOPICS TRACKING</span>
            </div>
            
            {weakTopics.length > 0 && (
              <button
                onClick={() => setQuizOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[10px] tracking-wider uppercase transition-all shadow shadow-indigo-600/30 active:scale-95 flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI custom quiz</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
            
            {/* Weaker area */}
            <div className="flex flex-col gap-2 bg-slate-950/20 border border-white/5 rounded-2xl p-4">
              <span className="text-[10px] font-bold text-amber-400 flex items-center gap-1 tracking-wider uppercase">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                <span>Weak Topics ({weakTopics.length})</span>
              </span>
              <div className="flex flex-wrap gap-1.5 mt-1 overflow-y-auto max-h-[160px] pr-1">
                {weakTopics.length > 0 ? (
                  weakTopics.map((t, idx) => (
                    <span key={idx} className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs font-medium text-amber-300">
                      {t}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500 font-light italic">No weak topics recorded. Amazing job!</span>
                )}
              </div>
            </div>

            {/* Mastered area */}
            <div className="flex flex-col gap-2 bg-slate-950/20 border border-white/5 rounded-2xl p-4">
              <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1 tracking-wider uppercase">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                <span>Strong Topics ({strongTopics.length})</span>
              </span>
              <div className="flex flex-wrap gap-1.5 mt-1 overflow-y-auto max-h-[160px] pr-1">
                {strongTopics.length > 0 ? (
                  strongTopics.map((t, idx) => (
                    <span key={idx} className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs font-medium text-emerald-300">
                      {t}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500 font-light italic">No strong topics recorded yet. Ace some quizzes to master them!</span>
                )}
              </div>
            </div>

          </div>
        </GlassCard>

        {/* Personalized recommendations */}
        <GlassCard className="flex flex-col gap-4 border border-white/10 min-h-[300px]">
          <div className="border-b border-white/5 pb-2.5">
            <h3 className="font-extrabold text-sm text-indigo-300 tracking-wider uppercase flex items-center gap-2">
              <Sparkles className="w-4.5 h-4.5 text-indigo-400 shrink-0" />
              <span>PERSONALIZED STUDY PLAN</span>
            </h3>
          </div>

          <div className="flex flex-col gap-3 flex-1 overflow-y-auto max-h-[220px] pr-1">
            {recommendations.map((rec, idx) => (
              <div 
                key={idx}
                className="flex items-start gap-3 bg-slate-950/30 border border-white/5 rounded-2xl p-3 hover:border-indigo-500/20 transition-all duration-300 group"
              >
                <div className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center text-xs font-bold ${
                  rec.type === 'weak' 
                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                    : rec.type === 'quiz'
                    ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                    : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                }`}>
                  {idx + 1}
                </div>
                <div className="flex-1 flex flex-col">
                  <span className="text-xs font-extrabold text-white group-hover:text-indigo-300 transition-colors uppercase tracking-tight">{rec.topic}</span>
                  <span className="text-xs font-light text-slate-400 mt-1 leading-relaxed">{rec.action}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-600 shrink-0 self-center group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all" />
              </div>
            ))}
          </div>
        </GlassCard>

      </div>

      {/* AI Revision Plan Section */}
      <div className="grid grid-cols-1 gap-6">
        <GlassCard className="flex flex-col gap-4 border border-white/10">
          <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
            <h3 className="font-extrabold text-sm text-indigo-300 tracking-wider uppercase flex items-center gap-2">
              <FileText className="w-4.5 h-4.5 text-indigo-400 shrink-0" />
              <span>AI-POWERED REVISION PLAN</span>
            </h3>
            <button
              onClick={handleGenerateRevisionPlan}
              disabled={generatingPlan}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[10px] tracking-wider uppercase transition-all shadow shadow-indigo-600/30 active:scale-95 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{generatingPlan ? 'Generating...' : 'Generate Plan'}</span>
            </button>
          </div>

          {revisionPlan.length > 0 ? (
            <div className="flex flex-col gap-3">
              {revisionPlan.map((item, idx) => (
                <div 
                  key={idx}
                  className="flex items-start gap-3 bg-slate-950/30 border border-white/5 rounded-2xl p-3.5 hover:border-indigo-500/20 transition-all duration-300 group"
                >
                  <div className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center text-xs font-bold ${
                    item.priority === 'high' 
                      ? 'bg-red-500/10 text-red-400 border border-red-500/20' 
                      : item.priority === 'medium'
                      ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                      : 'bg-green-500/10 text-green-400 border border-green-500/20'
                  }`}>
                    {item.priority === 'high' ? '!' : item.priority === 'medium' ? '~' : '✓'}
                  </div>
                  <div className="flex-1 flex flex-col">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-white group-hover:text-indigo-300 transition-colors uppercase tracking-tight">{item.topic}</span>
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md uppercase tracking-wider ${
                        item.priority === 'high' 
                          ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                          : item.priority === 'medium'
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          : 'bg-green-500/10 text-green-400 border border-green-500/20'
                      }`}>
                        {item.priority}
                      </span>
                    </div>
                    <span className="text-xs font-light text-slate-400 mt-1 leading-relaxed">{item.suggestedAction}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-600 shrink-0 self-center group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all" />
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-500 font-light">
              <FileText className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-xs">No revision plan generated yet. Click &quot;Generate Plan&quot; to create a personalized study roadmap based on your performance!</p>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Interactive AI Quiz Modal popup */}
      <QuizModal 
        isOpen={quizOpen} 
        onClose={() => setQuizOpen(false)} 
        onQuizComplete={onQuizComplete}
      />

    </div>
  );
};

export default Dashboard;
