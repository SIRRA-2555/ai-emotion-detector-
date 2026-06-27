import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MessageSquareCode, Award, ShieldAlert, Zap, Compass, Volume2 } from 'lucide-react';
import GlassCard from '../components/GlassCard';

const Landing = () => {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.15 }
    }
  };

  const itemVariants = {
    hidden: { y: 30, opacity: 0 },
    visible: { y: 0, opacity: 1, transition: { duration: 0.6, ease: "easeOut" } }
  };

  const features = [
    {
      title: "Real-time Voice Conversing",
      desc: "Speak naturally with Sentira AI. Advanced Whisper transcribing hears your questions flawlessly in real-time.",
      icon: Volume2,
      color: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20"
    },
    {
      title: "Neural Emotion Recognition",
      desc: "Detects emotional states like confusion, frustration, or happiness in real-time from your expressions.",
      icon: ShieldAlert,
      color: "text-pink-400 bg-pink-500/10 border-pink-500/20"
    },
    {
      title: "Adaptive Teaching Response",
      desc: "Struggling? Sentira AI slows down and guides you with analogies. Confident? He increases difficulty dynamically.",
      icon: Zap,
      color: "text-amber-400 bg-amber-500/10 border-amber-500/20"
    },
    {
      title: "Gamified XP Level System",
      desc: "Complete challenges, maintain study streaks, and gain XP to level up your active academic profile.",
      icon: Award,
      color: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20"
    },
    {
      title: "Personalized Study Paths",
      desc: "Tracks weaker topics and strong masteries to create custom study recommendations tailored to you.",
      icon: Compass,
      color: "text-teal-400 bg-teal-500/10 border-teal-500/20"
    },
    {
      title: "Interactive AI Quizzes",
      desc: "Generate dynamic multiple-choice quizzes targeting your specific weak areas with detailed explanations.",
      icon: MessageSquareCode,
      color: "text-purple-400 bg-purple-500/10 border-purple-500/20"
    }
  ];

  return (
    <div className="relative min-h-[calc(100vh-80px)] flex flex-col items-center justify-center py-10 px-4">
      {/* Decorative floating blurred orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-600/10 blur-[120px] rounded-full -z-10 animate-pulse-glow"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-600/10 blur-[120px] rounded-full -z-10 animate-pulse-glow" style={{ animationDelay: '1.5s' }}></div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="max-w-5xl w-full flex flex-col items-center text-center gap-6"
      >
        {/* Main Hero Header */}
        <motion.div variants={itemVariants} className="flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/20 px-4 py-2 rounded-full text-xs font-semibold text-indigo-300 tracking-wider uppercase">
          <Zap className="w-3.5 h-3.5 animate-pulse text-indigo-400" />
          <span>The Future of Personalized Learning</span>
        </motion.div>

        <motion.h1 variants={itemVariants} className="text-4xl sm:text-6xl font-extrabold tracking-tight max-w-3xl leading-[1.1]">
          Meet <span className="gradient-text-primary">Sentira AI</span>, the Emotion-Adaptive AI Voice Tutor
        </motion.h1>

        <motion.p variants={itemVariants} className="text-lg text-slate-300 max-w-2xl font-light leading-relaxed">
          A voice-first study assistant that senses your frustration, confusion, or confidence, adjusting his explanations and quizzes to match your real-time emotional pace.
        </motion.p>

        <motion.div variants={itemVariants} className="flex flex-wrap items-center justify-center gap-4 mt-4">
          <Link
            to="/login?tab=register"
            className="px-8 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-base transition-all shadow-lg shadow-indigo-600/20 active:scale-95 hover:shadow-indigo-600/40 hover:-translate-y-0.5"
          >
            Start Learning Free
          </Link>
          <Link
            to="/login"
            className="px-8 py-3.5 rounded-xl border border-white/10 hover:bg-white/5 text-slate-200 font-semibold text-base transition-all active:scale-95"
          >
            Sign In
          </Link>
        </motion.div>

        {/* Feature Grid Header */}
        <motion.h2 variants={itemVariants} className="text-2xl sm:text-3xl font-bold mt-20 tracking-tight">
          Designed to Understand You Completely
        </motion.h2>

        {/* Feature Grid */}
        <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full mt-6 text-left">
          {features.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <GlassCard key={idx} delay={idx * 0.05} className="flex flex-col gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center border ${feat.color}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white tracking-tight">{feat.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed font-light">{feat.desc}</p>
              </GlassCard>
            );
          })}
        </motion.div>

      </motion.div>
    </div>
  );
};

export default Landing;
