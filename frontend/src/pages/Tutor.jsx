import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { tutorAPI, filesAPI } from '../services/api';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Mic, MicOff, Send, Volume2, VolumeX, Sparkles, 
  Trash2, Brain, AlertTriangle, HelpCircle, 
  Smile, Flame, Award, Lightbulb, Play, Square,
  Camera, CameraOff, Eye, Activity, Target,
  History, RotateCcw, Archive, Paperclip, FileText, File, X, UploadCloud, Loader2, BookOpen
} from 'lucide-react';
import GlassCard from '../components/GlassCard';
import VoiceWave from '../components/VoiceWave';
import WebcamHUD from './../components/WebcamHUD';
import QuizModal from '../components/QuizModal';
import FileAnalysisModal from '../components/FileAnalysisModal';

const thinkingPhrases = [
  "Sentira AI is thinking... Generating response...",
  "Analyzing facial expression & visual telemetry...",
  "Synthesizing customized empathetic pedagogy...",
  "Mapping student cognitive milestones...",
  "Adapting linguistic rate and difficulty parameters...",
  "Formulating active neural coaching response...",
  "Synchronizing learning history and memory banks..."
];

const emotionConfig = {
  Neutral: { emoji: '😐', color: 'bg-slate-500/10 text-slate-400 border-slate-500/20 glow-border-cyan', avatar: 'from-indigo-600/30 via-slate-900 to-indigo-950', term: 'Neutral' },
  Confused: { emoji: '😕', color: 'bg-amber-500/10 text-amber-300 border-amber-500/20 glow-border-purple', avatar: 'from-amber-600/20 via-slate-900 to-indigo-950', term: 'Confused' },
  Frustrated: { emoji: '😤', color: 'bg-red-500/10 text-red-400 border-red-500/20 glow-border-purple', avatar: 'from-red-600/20 via-slate-900 to-indigo-950', term: 'Frustrated' },
  Happy: { emoji: '😊', color: 'bg-green-500/10 text-green-300 border-green-500/20 glow-border-cyan', avatar: 'from-green-600/20 via-slate-900 to-indigo-950', term: 'Happy' },
  Confident: { emoji: '😎', color: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20 glow-border-cyan', avatar: 'from-cyan-600/20 via-slate-900 to-indigo-950', term: 'Confident' },
  Sad: { emoji: '😢', color: 'bg-blue-500/10 text-blue-300 border-blue-500/20 glow-border-purple', avatar: 'from-blue-600/20 via-slate-900 to-indigo-950', term: 'Sad' },
  Angry: { emoji: '😡', color: 'bg-rose-500/10 text-rose-300 border-rose-500/20 glow-border-purple', avatar: 'from-rose-600/20 via-slate-900 to-indigo-950', term: 'Angry' },
  Tired: { emoji: '😴', color: 'bg-yellow-600/10 text-yellow-300 border-yellow-500/20 glow-border-purple', avatar: 'from-yellow-600/20 via-slate-900 to-indigo-950', term: 'Tired' },
  Focused: { emoji: '👁️‍🗨️', color: 'bg-teal-500/10 text-teal-300 border-teal-500/20 glow-border-cyan', avatar: 'from-teal-600/20 via-slate-900 to-indigo-950', term: 'Focused' },
  Surprised: { emoji: '😲', color: 'bg-pink-500/10 text-pink-300 border-pink-500/20 glow-border-cyan', avatar: 'from-pink-600/20 via-slate-900 to-indigo-950', term: 'Surprised' },
  Nervous: { emoji: '😰', color: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20 glow-border-purple', avatar: 'from-indigo-600/20 via-slate-900 to-indigo-950', term: 'Nervous' },
  Anxious: { emoji: '😟', color: 'bg-purple-500/10 text-purple-300 border-purple-500/20 glow-border-purple', avatar: 'from-purple-600/20 via-slate-900 to-indigo-950', term: 'Anxious' }
};

const CodeBlockCard = React.memo(({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-3 rounded-2xl border border-white/10 bg-slate-950 overflow-hidden shadow-xl max-w-full">
      {/* Code Header Bar */}
      <div className="flex items-center justify-between bg-slate-900/60 px-4 py-2 border-b border-white/5 text-[10px] font-black text-slate-400 tracking-wider font-mono">
        <span className="uppercase text-cyan-400 font-semibold">{language}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/40 hover:bg-slate-800 border border-white/5 text-slate-300 hover:text-white transition-all text-[9px] active:scale-95 cursor-pointer font-bold"
        >
          {copied ? 'COPIED!' : 'COPY CODE'}
        </button>
      </div>
      {/* Code Body */}
      <div className="p-4 overflow-x-auto font-mono text-xs leading-relaxed text-slate-300 bg-slate-950/80">
        <pre className="whitespace-pre">{code.trim()}</pre>
      </div>
    </div>
  );
});

const MarkdownViewer = React.memo(({ content }) => {
  if (!content) return null;

  const parts = content.split(/(```[\s\S]*?```)/g);

  const renderTextWithInlineFormatting = (text) => {
    const tokens = text.split(/(\*\*.*?\*\*|`.*?`|\$.*?\$)/g);
    return tokens.map((token, idx) => {
      if (token.startsWith('**') && token.endsWith('**')) {
        return <strong key={idx} className="font-extrabold text-white">{token.slice(2, -2)}</strong>;
      }
      if (token.startsWith('`') && token.endsWith('`')) {
        return <code key={idx} className="px-1.5 py-0.5 rounded bg-slate-950/60 border border-white/5 text-pink-400 font-mono text-xs">{token.slice(1, -1)}</code>;
      }
      if (token.startsWith('$') && token.endsWith('$')) {
        return <span key={idx} className="font-serif italic text-indigo-300 font-semibold">{token.slice(1, -1)}</span>;
      }
      return token;
    });
  };

  return (
    <div className="flex flex-col gap-2 text-slate-200">
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const rawCode = part.slice(3, -3);
          const firstLineBreak = rawCode.indexOf('\n');
          let language = 'code';
          let codeText = rawCode;

          if (firstLineBreak > -1) {
            language = rawCode.substring(0, firstLineBreak).trim() || 'code';
            codeText = rawCode.substring(firstLineBreak + 1);
          }

          return (
            <CodeBlockCard key={idx} language={language} code={codeText} />
          );
        }

        const lines = part.split('\n');
        return (
          <div key={idx} className="flex flex-col gap-1.5">
            {lines.map((line, lineIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lineIdx} className="h-0.5" />;

              if (trimmed.startsWith('#')) {
                const level = trimmed.match(/^#+/)[0].length;
                const headerText = trimmed.replace(/^#+\s*/, '');
                const sizeClass = 
                  level === 1 ? 'text-lg font-extrabold text-white mt-1.5' :
                  level === 2 ? 'text-base font-bold text-white mt-1' :
                  'text-sm font-semibold text-white mt-0.5';
                return (
                  <div key={lineIdx} className={sizeClass}>
                    {renderTextWithInlineFormatting(headerText)}
                  </div>
                );
              }

              if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                const bulletText = trimmed.substring(2);
                return (
                  <div key={lineIdx} className="flex items-start gap-1.5 pl-1.5 text-slate-300">
                    <span className="text-indigo-400 mt-1 shrink-0 font-bold">•</span>
                    <span className="flex-1 leading-relaxed text-xs sm:text-sm">{renderTextWithInlineFormatting(bulletText)}</span>
                  </div>
                );
              }

              return (
                <p key={lineIdx} className="leading-relaxed text-xs sm:text-sm text-slate-300">
                  {renderTextWithInlineFormatting(line)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
});

const StreamingText = React.memo(({ text, speed = 16, onComplete }) => {
  const [displayedText, setDisplayedText] = useState('');
  const wordsRef = useRef([]);
  const indexRef = useRef(0);
  const timerRef = useRef(null);
  const onCompleteRef = useRef(onComplete);

  // Keep the latest callback reference in a ref so useEffect does not trigger on change
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    wordsRef.current = text.split(/(\s+)/);
    indexRef.current = 0;
    setDisplayedText('');

    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      if (indexRef.current < wordsRef.current.length) {
        setDisplayedText(prev => prev + wordsRef.current[indexRef.current]);
        indexRef.current++;
      } else {
        clearInterval(timerRef.current);
        if (onCompleteRef.current) onCompleteRef.current();
      }
    }, speed);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [text, speed]);

  return (
    <div className="relative inline-block w-full">
      <MarkdownViewer content={displayedText} />
      {indexRef.current < wordsRef.current.length && (
        <span className="inline-block w-2 h-2 rounded-full bg-cyan-400 animate-ping absolute ml-1.5 mt-1" />
      )}
    </div>
  );
});

// SUB-COMPONENTS MEMOIZED FOR MAXIMUM PERFORMANCE

const TutorAvatar = React.memo(({ detectedEmotion, isPlayingAudio, isRecording, emotionConfig }) => {
  return (
    <GlassCard className="flex flex-col items-center justify-center p-6 text-center h-[240px] border border-white/10 shrink-0">
      <div className="relative mb-3">
        <div className={`w-24 h-24 rounded-full bg-gradient-to-b ${emotionConfig[detectedEmotion]?.avatar || 'from-indigo-600/30 via-slate-900 to-indigo-950'} flex items-center justify-center relative border border-white/10 transition-all duration-700 ${isPlayingAudio ? 'glow-avatar-speaking animate-pulse' : isRecording ? 'glow-avatar-listening animate-pulse' : 'glow-border-cyan'}`}>
          
          <div className={`w-18 h-18 rounded-full bg-slate-950 flex items-center justify-center relative ${isPlayingAudio ? 'scale-105' : ''} transition-all duration-300`}>
            <Brain className={`w-8 h-8 ${isPlayingAudio ? 'text-indigo-400 animate-pulse' : isRecording ? 'text-pink-500 scale-110' : 'text-indigo-600'} transition-all`} />
          </div>

          {(isPlayingAudio || isRecording) && (
            <div className="absolute inset-0 rounded-full border border-dashed border-indigo-400/40 animate-spin" style={{ animationDuration: '10s' }}></div>
          )}
        </div>

        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2">
          <AnimatePresence mode="wait">
            {isRecording ? (
              <motion.span
                key="rec"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="px-2.5 py-0.5 rounded-full bg-red-600 border border-red-500 text-[10px] font-bold text-white shadow shadow-red-600/30 tracking-widest uppercase animate-pulse"
              >
                Listening
              </motion.span>
            ) : isPlayingAudio ? (
              <motion.span
                key="speak"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="px-2.5 py-0.5 rounded-full bg-indigo-600 border border-indigo-500 text-[10px] font-bold text-white shadow shadow-indigo-600/30 tracking-widest uppercase"
              >
                Speaking
              </motion.span>
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      <h3 className="font-extrabold text-base tracking-wide text-white">Sentira AI</h3>
      <p className="text-[10px] text-indigo-400 tracking-wider font-semibold uppercase mt-0.5">AI Learning Coach</p>
    </GlassCard>
  );
});

const NeuralAdaptationMatrix = React.memo(({ detectedEmotion, confidenceScore, activeStrategy, mastery, emotionConfig }) => {
  return (
    <GlassCard className="flex flex-col gap-4 border border-white/10 shrink-0">
      <div className="flex items-center gap-2 text-indigo-300 font-bold text-sm tracking-wide border-b border-white/5 pb-2.5">
        <Sparkles className="w-4 h-4 text-indigo-400" />
        <span>NEURAL ADAPTATION MATRIX</span>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Detected Emotion</span>
        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-semibold transition-all duration-500 ${emotionConfig[detectedEmotion]?.color || 'bg-slate-500/10 text-slate-400 border-slate-500/20'}`}>
          <span className="text-lg">{emotionConfig[detectedEmotion]?.emoji}</span>
          <span className="capitalize">{detectedEmotion} ({confidenceScore}%)</span>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Active Strategy</span>
        <div className="flex items-start gap-2 bg-slate-950/40 border border-white/5 rounded-xl p-2.5 text-xs text-slate-300 leading-relaxed font-light">
          <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{activeStrategy}</span>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 tracking-wider uppercase">
          <span>Subject Mastery</span>
          <span className="text-indigo-400 font-extrabold">{mastery}%</span>
        </div>
        <div className="h-2 bg-slate-950/60 rounded-full overflow-hidden border border-white/5 p-0.5">
          <div 
            className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-full transition-all duration-1000 shadow-sm"
            style={{ width: `${mastery}%` }}
          ></div>
        </div>
      </div>
    </GlassCard>
  );
});

const StreakAchievements = React.memo(({ focusLevel, mastery, detectedEmotion }) => {
  return (
    <GlassCard className="flex flex-col gap-4 border border-white/10 shrink-0">
      <div className="flex items-center gap-2 text-indigo-300 font-bold text-sm tracking-wide border-b border-white/5 pb-2.5">
        <Flame className="w-4 h-4 text-orange-500 animate-pulse" />
        <span>STREAK & ACHIEVEMENTS</span>
      </div>

      <div className="flex items-center justify-between bg-gradient-to-r from-orange-600/20 to-amber-600/20 border border-orange-500/25 rounded-2xl p-3 shadow-md shadow-orange-500/5">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-full bg-orange-500/20 border border-orange-500/30 flex items-center justify-center relative">
            <Flame className="w-5.5 h-5.5 text-orange-500" />
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-orange-500"></span>
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-black text-orange-400 tracking-wide">3 DAY STREAK!</span>
            <span className="text-[9px] text-slate-400 font-medium">Keep learning every day</span>
          </div>
        </div>
        <div className="text-right">
          <span className="text-[10px] font-bold text-slate-500 block uppercase">Multiplier</span>
          <span className="text-xs font-black text-amber-300">1.5x XP</span>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Active Achievements</span>
        
        <div className="flex items-center gap-3 bg-slate-950/40 border border-white/5 rounded-xl p-2.5 text-left">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-all ${
            focusLevel > 80 
              ? 'bg-teal-500/15 border-teal-500/30 text-teal-400 shadow shadow-teal-500/10' 
              : 'bg-slate-800/20 border-white/5 text-slate-600'
          }`}>
            <Target className="w-4 h-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className={`text-[11px] font-bold truncate transition-all ${focusLevel > 80 ? 'text-slate-200' : 'text-slate-500'}`}>Focus Master</span>
            <span className="text-[9px] text-slate-500 leading-tight">Maintain &gt;80% focus index</span>
          </div>
        </div>

        <div className="flex items-center gap-3 bg-slate-950/40 border border-white/5 rounded-xl p-2.5 text-left">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-all ${
            mastery > 35 
              ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-400 shadow shadow-indigo-500/10' 
              : 'bg-slate-800/20 border-white/5 text-slate-600'
          }`}>
            <Award className="w-4 h-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className={`text-[11px] font-bold truncate transition-all ${mastery > 35 ? 'text-slate-200' : 'text-slate-500'}`}>Topic Conqueror</span>
            <span className="text-[9px] text-slate-500 leading-tight">Reach 35% subject mastery</span>
          </div>
        </div>

        <div className="flex items-center gap-3 bg-slate-950/40 border border-white/5 rounded-xl p-2.5 text-left">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-all ${
            detectedEmotion !== 'Neutral' 
              ? 'bg-pink-500/15 border-pink-500/30 text-pink-400 shadow shadow-pink-500/10' 
              : 'bg-slate-800/20 border-white/5 text-slate-600'
          }`}>
            <Smile className="w-4 h-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className={`text-[11px] font-bold truncate transition-all ${detectedEmotion !== 'Neutral' ? 'text-slate-200' : 'text-slate-500'}`}>Empathy Ally</span>
            <span className="text-[9px] text-slate-500 leading-tight">Unlocks on non-neutral expression</span>
          </div>
        </div>
      </div>
    </GlassCard>
  );
});

const AssistantBubbleActions = ({ text, speakText, isPlayingAudio, activeSpeakingText, stopPlayback, onDelete }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
      <button
        onClick={handleCopy}
        className="p-1 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-white/10 text-slate-400 hover:text-cyan-400 transition-all cursor-pointer shadow-lg active:scale-90"
        title="Copy explanation"
      >
        {copied ? (
          <span className="text-[8px] font-black px-1 text-cyan-400 font-mono tracking-wider">COPIED!</span>
        ) : (
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 002 2h2a2 2 0 002-2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
          </svg>
        )}
      </button>
      {activeSpeakingText === text && isPlayingAudio ? (
        <button 
          onClick={stopPlayback}
          className="p-1 rounded-lg bg-red-500/90 hover:bg-red-600 border border-red-500/30 text-white transition-all cursor-pointer shadow-lg active:scale-90 animate-pulse flex items-center justify-center"
          title="Mute explanation"
        >
          <VolumeX className="w-3.5 h-3.5 text-white" />
        </button>
      ) : (
        <button 
          onClick={() => speakText(text)}
          className="p-1 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-white/10 text-slate-400 hover:text-indigo-400 transition-all cursor-pointer shadow-lg active:scale-90 flex items-center justify-center"
          title="Replay explanation"
        >
          <Volume2 className="w-3.5 h-3.5" />
        </button>
      )}
      {onDelete && (
        <button 
          onClick={onDelete}
          className="p-1 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-white/10 text-slate-400 hover:text-red-400 transition-all cursor-pointer shadow-lg active:scale-90"
          title="Move to Recently Deleted"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};

const ChatFeed = React.memo(({
  messages,
  loading,
  thinkingIndex,
  user,
  speakText,
  isPlayingAudio,
  activeSpeakingText,
  stopPlayback,
  emotionConfig,
  chatBottomRef,
  chatContainerRef,
  onDeleteMessage,
  onActionClick,
  onScroll
}) => {
  return (
    <div 
      ref={chatContainerRef} 
      onScroll={onScroll}
      className="flex-1 p-6 overflow-y-auto flex flex-col gap-4 bg-slate-950/10"
    >
      {messages.map((msg, index) => {
        const isUser = msg.role === 'user';
        return (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className={`flex flex-col max-w-[80%] ${isUser ? 'self-end items-end' : 'self-start items-start'}`}
          >
            {/* Bubble details */}
            <div className={`flex items-center gap-1.5 text-[9px] font-bold text-slate-500 mb-1.5 uppercase ${isUser ? 'flex-row-reverse' : ''}`}>
              <span>{isUser ? user?.username || 'You' : 'Sentira AI'}</span>
              <span>•</span>
              <span>
                {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
              </span>
              {!isUser && msg.strategy && (
                <>
                  <span>•</span>
                  <span className="text-purple-400/80 font-semibold italic">{msg.strategy.split('.')[0]}</span>
                </>
              )}
            </div>

            {/* Main bubble body */}
            <div className={`px-4 py-3 rounded-2xl border text-sm leading-relaxed relative group ${
              isUser 
                ? 'bg-indigo-600 text-white border-indigo-500 rounded-tr-none shadow shadow-indigo-600/10 font-normal font-sans' 
                : 'bg-slate-900/60 text-slate-200 border-white/5 rounded-tl-none font-light animate-fade-in font-sans'
            }`}>
              {isUser ? (
                <div className="flex flex-col gap-2.5">
                  {msg.fileName && (
                    <div className="flex items-center gap-3 bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl p-2.5 max-w-full text-slate-200 select-none shadow-sm transition-all">
                      <div className="w-9 h-9 rounded-lg bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-200 shrink-0">
                        {['PNG', 'JPG', 'JPEG', 'WEBP'].includes(msg.fileType?.toUpperCase()) ? (
                          <span className="text-sm">🖼️</span>
                        ) : msg.fileType?.toUpperCase() === 'PDF' ? (
                          <span className="text-sm">📕</span>
                        ) : (
                          <FileText className="w-4.5 h-4.5" />
                        )}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-bold truncate leading-snug">{msg.fileName}</span>
                        <span className="text-[9px] text-white/50 leading-none uppercase font-mono mt-0.5">{msg.fileType || 'File'}</span>
                      </div>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                </div>
              ) : msg.isStreaming ? (
                <div className="relative inline-block w-full">
                  <MarkdownViewer content={msg.text} />
                  {msg.text && (
                    <span className="inline-block w-2 h-2 rounded-full bg-cyan-400 animate-ping ml-1.5" />
                  )}
                  {!msg.text && (
                    <div className="flex flex-col gap-2 w-full">
                      <div className="h-3 bg-slate-800/60 rounded-lg w-4/5 shimmer-loading animate-pulse"></div>
                      <div className="h-3 bg-slate-800/60 rounded-lg w-3/5 shimmer-loading animate-pulse" style={{ animationDelay: '0.15s' }}></div>
                      <div className="h-3 bg-slate-800/60 rounded-lg w-2/5 shimmer-loading animate-pulse" style={{ animationDelay: '0.3s' }}></div>
                    </div>
                  )}
                </div>
              ) : msg.animate ? (
                <StreamingText 
                  text={msg.text} 
                  onComplete={() => {
                    msg.animate = false;
                  }} 
                />
              ) : (
                <MarkdownViewer content={msg.text} />
              )}
              
              {!isUser && (
                <AssistantBubbleActions 
                  text={msg.text} 
                  speakText={speakText} 
                  isPlayingAudio={isPlayingAudio}
                  activeSpeakingText={activeSpeakingText}
                  stopPlayback={stopPlayback}
                  onDelete={msg._id ? () => onDeleteMessage(msg._id) : null} 
                />
              )}
            </div>

            {isUser && (
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                {/* Face Emotion Badge (omitted if camera was offline / null) */}
                {(msg.faceEmotion || msg.emotion) && (
                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded-xl border backdrop-blur-md shadow-sm ${
                    emotionConfig[msg.faceEmotion || msg.emotion]?.color || 'bg-slate-500/10 text-slate-400 border-slate-500/20 glow-border-cyan'
                  } flex items-center gap-1.5 transition-all select-none`}>
                    <span>📷</span>
                    <span className="text-[9px] uppercase tracking-wider text-slate-400/80 font-black mr-0.5">Face:</span>
                    <span>{emotionConfig[msg.faceEmotion || msg.emotion]?.emoji}</span>
                    <span className="capitalize">{msg.faceEmotion || msg.emotion}</span>
                  </span>
                )}

                {/* Text Sentiment Badge */}
                <span className={`text-[10px] font-bold px-2.5 py-1 rounded-xl border backdrop-blur-md shadow-sm ${
                  emotionConfig[msg.textSentiment]?.color || 'bg-slate-500/10 text-slate-400 border-slate-500/20 glow-border-cyan'
                } flex items-center gap-1.5 transition-all select-none`}>
                  <span>✍️</span>
                  <span className="text-[9px] uppercase tracking-wider text-slate-400/80 font-black mr-0.5">Text:</span>
                  <span>{emotionConfig[msg.textSentiment]?.emoji || '🔍'}</span>
                  <span className="capitalize">
                    {msg.textSentiment || 'Neutral'}
                    {msg.textConfidence ? ` (${msg.textConfidence}%)` : ''}
                  </span>
                </span>
              </div>
            )}
          </motion.div>
        );
      })}

      {loading && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col self-start max-w-[85%] items-start my-4 w-full"
        >
          <div className="flex items-center gap-2 text-[8px] font-mono font-bold text-slate-500 mb-1.5 uppercase tracking-widest animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0"></span>
            <span>{thinkingPhrases[thinkingIndex]}</span>
          </div>
          <div className="relative overflow-hidden w-full max-w-md p-4 rounded-3xl border bg-gradient-to-tr from-slate-950/65 to-slate-900/65 text-slate-400 border-white/10 rounded-tl-none font-light shadow-2xl">
            {/* Shimmer overlay */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full animate-shimmer"></div>
            
            {/* Holographic scanning overlay */}
            <div className="flex flex-col gap-2 w-full">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500/80 animate-bounce" style={{ animationDelay: '0ms' }}></span>
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500/80 animate-bounce" style={{ animationDelay: '150ms' }}></span>
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-500/80 animate-bounce" style={{ animationDelay: '300ms' }}></span>
                </div>
                <span className="text-[9px] font-mono text-indigo-400/80 tracking-wider">[ COGNITIVE SCAN ACTIVE ]</span>
              </div>
              <div className="space-y-1.5 mt-1">
                <div className="h-2 w-11/12 rounded bg-white/5 animate-pulse"></div>
                <div className="h-2 w-9/12 rounded bg-white/5 animate-pulse"></div>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {messages.length <= 1 && (
        <div className="flex flex-col items-center justify-center my-auto w-full py-4 shrink-0">
          {/* Holographic Pulse Centerpiece */}
          <div className="relative flex items-center justify-center w-20 h-20 mb-4 select-none">
            {/* Breathing gradient rings */}
            <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-indigo-500/20 via-purple-500/20 to-pink-500/20 animate-ping" style={{ animationDuration: '3s' }}></div>
            <div className="absolute inset-2 rounded-full bg-slate-900/90 border border-white/10 flex items-center justify-center shadow-[0_0_20px_rgba(99,102,241,0.25)] animate-pulse-glow">
              <Brain className="w-7 h-7 text-indigo-400" />
            </div>
            {/* Minimal particle dots */}
            <span className="absolute top-0 left-0 w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: '0ms' }}></span>
            <span className="absolute bottom-2 right-1 w-1 h-1 rounded-full bg-pink-400 animate-bounce" style={{ animationDelay: '400ms' }}></span>
            <span className="absolute top-3 right-0 w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '800ms' }}></span>
          </div>

          <h3 className="text-base font-extrabold text-white text-center gradient-text-cyber uppercase tracking-wider select-none mb-1">Sentira Neural Study Deck</h3>
          <p className="text-xs text-slate-400 font-light text-center max-w-sm mb-6 px-4 leading-relaxed select-none">Select a multimodal deck action below to synchronize your presentation materials and initiate AI visual scans.</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-w-xl mx-auto w-full px-4">
            <div 
              onClick={() => onActionClick('syllabus')}
              className="p-3.5 rounded-2xl border border-white/5 bg-slate-900/40 hover:bg-slate-900/60 hover:border-indigo-500/30 transition-all duration-300 cursor-pointer group shadow-lg flex flex-col gap-1.5 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-12 h-12 bg-indigo-500/5 rounded-full blur-xl group-hover:bg-indigo-500/10"></div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 group-hover:scale-105 transition-transform shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <h4 className="font-bold text-slate-200 group-hover:text-indigo-400 transition-colors text-xs uppercase tracking-wider">Syllabus Deep-Dive</h4>
              </div>
              <p className="text-[11px] text-slate-400 font-light leading-relaxed">Ask Sentira AI to outline your presentation's core concepts or explain analogies step-by-step.</p>
            </div>

            <div 
              onClick={() => onActionClick('quiz')}
              className="p-3.5 rounded-2xl border border-white/5 bg-slate-900/40 hover:bg-slate-900/60 hover:border-amber-500/30 transition-all duration-300 cursor-pointer group shadow-lg flex flex-col gap-1.5 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-12 h-12 bg-amber-500/5 rounded-full blur-xl group-hover:bg-amber-500/10"></div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 group-hover:scale-105 transition-transform shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h4 className="font-bold text-slate-200 group-hover:text-amber-400 transition-colors text-xs uppercase tracking-wider">AI viva Checkup</h4>
              </div>
              <p className="text-[11px] text-slate-400 font-light leading-relaxed">Launch an instant interactive checkup quiz adapted by Sentira AI to test your slide understanding.</p>
            </div>

            <div 
              onClick={() => onActionClick('file')}
              className="p-3.5 rounded-2xl border border-white/5 bg-slate-900/40 hover:bg-slate-900/60 hover:border-cyan-500/30 transition-all duration-300 cursor-pointer group shadow-lg flex flex-col gap-1.5 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-12 h-12 bg-cyan-500/5 rounded-full blur-xl group-hover:bg-cyan-500/10"></div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 group-hover:scale-105 transition-transform shrink-0">
                  <UploadCloud className="w-4 h-4" />
                </div>
                <h4 className="font-bold text-slate-200 group-hover:text-cyan-400 transition-colors text-xs uppercase tracking-wider">Multimodal Slides Inspector</h4>
              </div>
              <p className="text-[11px] text-slate-400 font-light leading-relaxed">Upload slides or notes. Sentira AI will extract content, summarize, and generate viva questions.</p>
            </div>

            <div 
              onClick={() => onActionClick('voice')}
              className="p-3.5 rounded-2xl border border-white/5 bg-slate-900/40 hover:bg-slate-900/60 hover:border-pink-500/30 transition-all duration-300 cursor-pointer group shadow-lg flex flex-col gap-1.5 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-12 h-12 bg-pink-500/5 rounded-full blur-xl group-hover:bg-pink-500/10"></div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-400 group-hover:scale-105 transition-transform shrink-0">
                  <Mic className="w-4 h-4" />
                </div>
                <h4 className="font-bold text-slate-200 group-hover:text-pink-400 transition-colors text-xs uppercase tracking-wider">Verbal AI Speech Mode</h4>
              </div>
              <p className="text-[11px] text-slate-400 font-light leading-relaxed">Turn on your microphone and engage in a real-time hands-free verbal review session with Sentira AI.</p>
            </div>
          </div>
        </div>
      )}

      <div ref={chatBottomRef} />
    </div>
  );
});

const ChatInputBar = React.memo(({
  textInput,
  setTextInput,
  isRecording,
  loading,
  handleTextSubmit,
  startRecording,
  stopRecording,
  activeAttachment,
  setActiveAttachment,
  uploading,
  uploadProgress,
  handleFileUpload
}) => {
  const fileInputRef = useRef(null);

  return (
    <div className="flex flex-col border-t border-white/10 bg-slate-900/40 backdrop-blur-md shrink-0">
      {/* Upload Progress Bar */}
      {uploading && (
        <div className="w-full h-1 bg-slate-950 overflow-hidden">
          <div className="h-full bg-cyan-400 transition-all duration-300" style={{ width: `${uploadProgress}%` }}></div>
        </div>
      )}

      {/* Active attachment bubble preview */}
      {activeAttachment && (
        <div className="px-6 py-2.5 bg-slate-950/30 border-b border-white/5 flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-2.5 text-slate-200">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-400">
              {['PNG', 'JPG', 'JPEG', 'WEBP'].includes(activeAttachment.fileType?.toUpperCase()) ? (
                <span className="text-sm">🖼️</span>
              ) : activeAttachment.fileType?.toUpperCase() === 'PDF' ? (
                <span className="text-sm">📕</span>
              ) : (
                <FileText className="w-4 h-4" />
              )}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold truncate leading-none">{activeAttachment.originalName}</span>
              <span className="text-[9px] text-slate-400 font-mono mt-1 uppercase leading-none">{activeAttachment.fileType || 'File'}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveAttachment(null)}
            className="p-1 rounded-lg border border-white/5 text-slate-500 hover:text-white hover:bg-white/5 transition-all cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main input controls */}
      <div className="px-6 py-4 flex items-center gap-3">
        <button
          onClick={isRecording ? stopRecording : startRecording}
          disabled={loading || uploading}
          className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 border transition-all cursor-pointer ${
            isRecording
              ? 'bg-red-600 hover:bg-red-500 border-red-500 animate-pulse text-white shadow-lg shadow-red-600/30'
              : 'bg-indigo-600 hover:bg-indigo-500 border-indigo-500 text-white shadow-lg shadow-indigo-600/20'
          } active:scale-90 disabled:opacity-40 disabled:cursor-not-allowed`}
          title={isRecording ? "Stop speaking" : "Speak to Sentira AI"}
        >
          {isRecording ? <MicOff className="w-6 h-6 animate-pulse" /> : <Mic className="w-6 h-6" />}
        </button>

        <form onSubmit={handleTextSubmit} className="flex-1 flex items-center gap-2">
          {/* File Input explorer hidden */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileUpload(e.target.files[0]);
              }
            }}
            className="hidden"
          />

          {/* Attachment Paperclip Button */}
          <button
            type="button"
            disabled={isRecording || loading || uploading}
            onClick={() => fileInputRef.current?.click()}
            className="w-12 h-12 rounded-xl bg-slate-950/60 border border-white/10 hover:border-indigo-500/40 text-slate-400 hover:text-indigo-400 flex items-center justify-center shrink-0 transition-all active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="Attach documents or images"
          >
            {uploading ? (
              <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
            ) : (
              <Paperclip className="w-5 h-5" />
            )}
          </button>

          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            disabled={isRecording || loading}
            placeholder={isRecording ? "Listening to your voice..." : "Type your answer or ask Sentira AI a question..."}
            className="flex-1 px-4 py-3 rounded-2xl glass-input text-sm disabled:opacity-40 disabled:cursor-not-allowed text-white focus:outline-none focus:border-indigo-500/50 focus:shadow-[0_0_15px_rgba(99,102,241,0.25)] transition-all duration-300 placeholder:text-slate-500"
          />
          
          <button
            type="submit"
            disabled={isRecording || loading || (!textInput.trim() && !activeAttachment)}
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer ${
              (textInput.trim() || activeAttachment) && !(isRecording || loading)
                ? 'bg-indigo-600 border border-indigo-500 text-white shadow-lg shadow-indigo-600/35 hover:bg-indigo-500 hover:scale-102 hover:shadow-[0_0_20px_rgba(99,102,241,0.5)]'
                : 'bg-slate-950/60 border border-white/10 text-slate-400'
            }`}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
});

const ChatHistoryDrawer = React.memo(({ isOpen, onClose, activeMessages, onDeleteSingle, loading, emotionConfig }) => {
  if (!isOpen) return null;

  return (
    <div 
      className="absolute top-0 right-0 h-full w-[350px] z-50 bg-slate-950/95 border-l border-white/10 shadow-2xl p-5 flex flex-col transition-all duration-300 ease-out transform animate-fade-in"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4 shrink-0">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-indigo-400 animate-pulse" />
          <h3 className="font-extrabold text-sm tracking-wider text-slate-200 uppercase font-sans">
            CHAT HISTORY
          </h3>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg border border-white/5 text-slate-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer"
        >
          ✕
        </button>
      </div>

      {/* Info Info Alert */}
      <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-3 mb-4 shrink-0 flex items-start gap-2.5">
        <Brain className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
        <p className="text-[10px] text-indigo-300/90 leading-relaxed font-sans">
          This displays your active chat logs with Sentira AI. You can review your previous queries and delete any responses if desired.
        </p>
      </div>

      {/* Chat list */}
      <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-3 scrollbar-thin">
        {activeMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center text-slate-500 gap-2">
            <History className="w-10 h-10 text-slate-600 stroke-[1.5]" />
            <span className="text-xs font-semibold font-sans">No active chats in history</span>
          </div>
        ) : (
          [...activeMessages].reverse().map((msg, index) => {
            const isUser = msg.role === 'user';
            return (
              <div 
                key={msg._id || index} 
                className={`bg-slate-900/30 border border-white/5 rounded-2xl p-3 flex flex-col gap-2 transition-all hover:bg-slate-900/50 group relative ${isUser ? 'border-indigo-500/10' : ''}`}
              >
                {/* Meta details */}
                <div className="flex justify-between items-center text-[8px] font-black text-slate-500 tracking-wider uppercase">
                  <span className={isUser ? 'text-indigo-400 font-bold' : 'text-cyan-400 font-bold'}>{isUser ? 'YOU' : 'SENTIRA AI'}</span>
                  <span>{msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                </div>
                
                {/* Text excerpt */}
                <p className="text-slate-300 text-[11px] leading-relaxed line-clamp-4 font-sans">
                  {msg.text ? msg.text.replace(/[*_#`\-~]/g, '') : ''}
                </p>

                {/* Badges/Emotion Info & Single Action */}
                <div className="flex items-center justify-between mt-1 pt-1.5 border-t border-white/5">
                  <div className="flex gap-1 items-center">
                    {(msg.faceEmotion || msg.emotion) && (
                      <span className="text-[8px] text-slate-400 flex items-center gap-0.5">
                        {emotionConfig[msg.faceEmotion || msg.emotion]?.emoji || '😐'} {msg.faceEmotion || msg.emotion}
                      </span>
                    )}
                  </div>
                  {msg._id && (
                    <button
                      onClick={() => onDeleteSingle(msg._id)}
                      disabled={loading}
                      className="flex items-center gap-1 px-2 py-0.5 rounded border border-white/5 hover:border-red-500/30 hover:bg-red-500/10 text-slate-500 hover:text-red-400 text-[9px] font-bold tracking-wide transition-all cursor-pointer active:scale-95"
                      title="Move to Recently Deleted"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                      <span>DELETE</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
});

const RecentlyDeletedDrawer = React.memo(({ isOpen, onClose, deletedMessages, onRestoreSingle, onRestoreAll, loading }) => {
  if (!isOpen) return null;

  return (
    <div 
      className="absolute top-0 right-0 h-full w-[350px] z-50 bg-slate-950/95 border-l border-white/10 shadow-2xl p-5 flex flex-col transition-all duration-300 ease-out transform"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4 shrink-0">
        <div className="flex items-center gap-2">
          <Trash2 className="w-5 h-5 text-amber-400 animate-pulse" />
          <h3 className="font-extrabold text-sm tracking-wider text-slate-200 uppercase font-sans">
            RECENTLY DELETED
          </h3>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg border border-white/5 text-slate-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer"
        >
          ✕
        </button>
      </div>

      {/* Info Warning Alert */}
      <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 mb-4 shrink-0 flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <p className="text-[10px] text-amber-300/90 leading-relaxed font-sans">
          Messages stay here for <strong>30 days</strong> before they are automatically permanently deleted from our database.
        </p>
      </div>

      {/* Bulk actions */}
      {deletedMessages.length > 0 && (
        <button
          onClick={onRestoreAll}
          disabled={loading}
          className="w-full mb-4 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 border border-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 shrink-0 cursor-pointer shadow-md shadow-indigo-600/10"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>RESTORE ALL ACTIVE CHATS</span>
        </button>
      )}

      {/* Deleted list */}
      <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-3 scrollbar-thin">
        {deletedMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center text-slate-500 gap-2">
            <Archive className="w-10 h-10 text-slate-600 stroke-[1.5]" />
            <span className="text-xs font-semibold font-sans">No recently deleted chats</span>
          </div>
        ) : (
          deletedMessages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div 
                key={msg._id} 
                className="bg-slate-900/30 border border-white/5 rounded-2xl p-3 flex flex-col gap-2 transition-all hover:bg-slate-900/50 group relative"
              >
                {/* Meta details */}
                <div className="flex justify-between items-center text-[8px] font-black text-slate-500 tracking-wider uppercase">
                  <span>{isUser ? 'YOU' : 'SENTIRA AI'}</span>
                  <span>{msg.timestamp ? new Date(msg.timestamp).toLocaleDateString() : ''}</span>
                </div>
                
                {/* Text excerpt */}
                <p className="text-slate-300 text-[11px] leading-relaxed line-clamp-3 font-sans">
                  {msg.text ? msg.text.replace(/[*_#`\-~]/g, '') : ''}
                </p>

                {/* Individual Action */}
                <div className="flex items-center justify-end mt-1">
                  <button
                    onClick={() => onRestoreSingle(msg._id)}
                    disabled={loading}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-white/5 hover:border-indigo-500/30 hover:bg-indigo-500/10 text-slate-400 hover:text-indigo-400 text-[10px] font-bold tracking-wide transition-all cursor-pointer active:scale-95"
                    title="Restore message"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>RESTORE</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
});

const RecentUploadsDrawer = React.memo(({ isOpen, onClose, uploadedFiles, onDeleteFile, onViewAnalysis, loading }) => {
  const [expandedFileId, setExpandedFileId] = useState(null);
  
  if (!isOpen) return null;

  return (
    <div 
      className="absolute top-0 right-0 h-full w-[350px] z-50 bg-slate-950/95 border-l border-white/10 shadow-2xl p-5 flex flex-col transition-all duration-300 ease-out transform animate-fade-in"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4 shrink-0">
        <div className="flex items-center gap-2">
          <UploadCloud className="w-5 h-5 text-cyan-400 animate-pulse" />
          <h3 className="font-extrabold text-sm tracking-wider text-slate-200 uppercase font-sans">
            RECENT UPLOADS
          </h3>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg border border-white/5 text-slate-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer"
        >
          ✕
        </button>
      </div>

      {/* Info Help */}
      <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-xl p-3 mb-4 shrink-0 flex items-start gap-2.5">
        <Brain className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <p className="text-[10px] text-cyan-300/90 leading-relaxed font-sans">
          Click contextually indexed slide files below to expand Sentira AI's slide summary outlines, delivery tips, and viva questions.
        </p>
      </div>

      {/* Files list */}
      <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-3 scrollbar-thin">
        {uploadedFiles.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center text-slate-500 gap-2">
            <UploadCloud className="w-10 h-10 text-slate-600 stroke-[1.5]" />
            <span className="text-xs font-semibold font-sans text-slate-400">No documents uploaded yet</span>
          </div>
        ) : (
          uploadedFiles.map((file) => {
            const isExpanded = expandedFileId === file._id;
            const hasAnalysis = file.analysis && (file.analysis.summary || file.analysis.vivaQuestions?.length > 0);
            
            return (
              <div 
                key={file._id} 
                className="bg-slate-900/30 border border-white/5 rounded-2xl p-3 flex flex-col gap-2.5 hover:bg-slate-900/40 transition-all group"
              >
                <div className="flex items-center justify-between gap-3 w-full">
                  <div 
                    onClick={() => {
                      if (hasAnalysis) {
                        setExpandedFileId(isExpanded ? null : file._id);
                      }
                    }}
                    className={`flex items-center gap-2.5 min-w-0 flex-1 ${hasAnalysis ? 'cursor-pointer select-none' : ''}`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shrink-0">
                      {['PNG', 'JPG', 'JPEG', 'WEBP'].includes(file.fileType?.toUpperCase()) ? (
                        <span className="text-xs">🖼️</span>
                      ) : file.fileType?.toUpperCase() === 'PDF' || file.fileType?.toUpperCase() === 'PPT' || file.fileType?.toUpperCase() === 'PPTX' ? (
                        <span className="text-xs">📕</span>
                      ) : (
                        <FileText className="w-4 h-4 shrink-0" />
                      )}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold truncate text-slate-200 group-hover:text-cyan-400 transition-colors">{file.originalName}</span>
                      <span className="text-[9px] text-slate-500 font-mono mt-0.5 leading-none uppercase">
                        {file.fileType || 'File'} • {Math.round(file.fileSize / 1024)} KB 
                        {hasAnalysis && (
                          <span className="text-indigo-400 ml-1.5 font-bold tracking-widest">[ COGNITIVE SCAN ACTIVE ]</span>
                        )}
                      </span>
                    </div>
                  </div>
                  
                  <button
                    onClick={() => onDeleteFile(file._id)}
                    disabled={loading}
                    className="p-1.5 rounded-lg border border-white/5 hover:border-red-500/30 hover:bg-red-500/10 text-slate-500 hover:text-red-400 transition-all cursor-pointer shrink-0 active:scale-95"
                    title="Delete document index"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Collapsible Inspector details */}
                {isExpanded && hasAnalysis && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="border-t border-white/5 pt-3 flex flex-col gap-3 text-xs leading-relaxed font-sans"
                  >
                    {/* View Deep Analysis Button */}
                    <button
                      onClick={() => onViewAnalysis(file)}
                      className="w-full py-2 bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-md active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Launch Full Interactive Analysis</span>
                    </button>

                    {/* Summary */}
                    {file.analysis.summary && (
                      <div className="bg-slate-950/40 border border-white/5 rounded-xl p-2.5">
                        <div className="flex items-center gap-1.5 font-extrabold text-[9px] text-cyan-400 tracking-wider uppercase mb-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          <span>Outline Summaries</span>
                        </div>
                        <p className="text-[10.5px] font-light text-slate-300 whitespace-pre-line leading-relaxed">{file.analysis.summary}</p>
                      </div>
                    )}

                    {/* Presentation Delivery Tips */}
                    {file.analysis.presentationTips?.length > 0 && (
                      <div className="bg-slate-950/40 border border-white/5 rounded-xl p-2.5">
                        <div className="flex items-center gap-1.5 font-extrabold text-[9px] text-purple-400 tracking-wider uppercase mb-1.5">
                          <Lightbulb className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                          <span>Presentation Tips</span>
                        </div>
                        <ul className="list-disc list-inside space-y-1 text-[10.5px] font-light text-slate-400 pl-1 leading-relaxed">
                          {file.analysis.presentationTips.map((tip, i) => (
                            <li key={i}><span className="text-slate-300">{tip}</span></li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Likely Viva Questions */}
                    {file.analysis.vivaQuestions?.length > 0 && (
                      <div className="bg-slate-950/40 border border-white/5 rounded-xl p-2.5">
                        <div className="flex items-center gap-1.5 font-extrabold text-[9px] text-pink-400 tracking-wider uppercase mb-1.5">
                          <HelpCircle className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                          <span>viva prep checklist</span>
                        </div>
                        <ul className="list-decimal list-inside space-y-1 text-[10.5px] font-light text-slate-400 pl-1 leading-relaxed">
                          {file.analysis.vivaQuestions.map((q, i) => (
                            <li key={i}><span className="text-slate-300 italic">"{q}"</span></li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Suggest Improvements */}
                    {file.analysis.improvements?.length > 0 && (
                      <div className="bg-slate-950/40 border border-white/5 rounded-xl p-2.5">
                        <div className="flex items-center gap-1.5 font-extrabold text-[9px] text-amber-400 tracking-wider uppercase mb-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>Slide Improvements</span>
                        </div>
                        <ul className="list-disc list-inside space-y-1 text-[10.5px] font-light text-slate-400 pl-1 leading-relaxed">
                          {file.analysis.improvements.map((imp, i) => (
                            <li key={i}><span className="text-slate-300">{imp}</span></li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </motion.div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
});

const TelemetryDrawer = React.memo(({ isOpen, onClose, telemetry, emotionConfig }) => {
  if (!isOpen) return null;

  return (
    <div 
      className="absolute top-0 right-0 h-full w-[320px] z-50 bg-slate-950/95 border-l border-white/10 shadow-2xl p-5 flex flex-col transition-all duration-300 ease-out transform"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4 shrink-0">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-cyan-400 animate-pulse" />
          <h3 className="font-extrabold text-sm tracking-wider text-slate-200 uppercase font-sans">
            SESSION TELEMETRY
          </h3>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg border border-white/5 text-slate-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer"
        >
          ✕
        </button>
      </div>

      {/* Stats Summary */}
      <div className="flex flex-col gap-3 overflow-y-auto pr-1 flex-1 scrollbar-thin">
        <div className="bg-slate-900/40 border border-white/5 rounded-2xl p-4 flex flex-col gap-3">
          <span className="text-[10px] font-black text-indigo-400 tracking-wider uppercase font-sans">Live Focus Metrics</span>
          
          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Focus Threshold</span>
              <span className="font-bold text-cyan-400">{telemetry.focus}%</span>
            </div>
            <div className="h-1.5 bg-slate-950 rounded-full overflow-hidden">
              <div className="h-full bg-cyan-400 transition-all duration-500" style={{ width: `${telemetry.focus}%` }}></div>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Active Engagement</span>
              <span className="font-bold text-purple-400">{telemetry.engagement}%</span>
            </div>
            <div className="h-1.5 bg-slate-950 rounded-full overflow-hidden">
              <div className="h-full bg-purple-400 transition-all duration-500" style={{ width: `${telemetry.engagement}%` }}></div>
            </div>
          </div>
        </div>

        {/* Timeline Mapping */}
        <div className="flex flex-col gap-2 mt-2">
          <span className="text-[10px] font-black text-indigo-400 tracking-wider uppercase px-1 font-sans">Continuous Emotion Log</span>
          
          <div className="flex flex-col gap-2.5 max-h-[220px] overflow-y-auto pr-1">
            {(!telemetry.emotionHistory || telemetry.emotionHistory.length === 0) ? (
              <div className="text-center py-6 text-xs text-slate-500 font-sans">
                No scanning history captured yet
              </div>
            ) : (
              telemetry.emotionHistory.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between bg-slate-900/20 border border-white/5 rounded-xl p-2.5 transition-all hover:bg-slate-900/40">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{emotionConfig[item.emotion.split(' ')[0]]?.emoji || '😐'}</span>
                    <span className="text-xs font-semibold text-slate-200 capitalize font-sans">{item.emotion}</span>
                  </div>
                  <span className="text-[9px] font-mono text-slate-400">{item.time}</span>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="bg-slate-900/20 border border-white/5 rounded-xl p-3 mt-2 shrink-0">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1 font-sans">Telemetry Status</span>
          <p className="text-[10px] text-slate-500 leading-relaxed font-light font-sans">
            Continuous face mesh metrics syncing at 5s intervals. Facial contour warp vectors analyzed locally at 60 FPS.
          </p>
        </div>
      </div>
    </div>
  );
});

const LeftPanel = React.memo(({
  telemetryRef,
  activeStrategy,
  mastery,
  isPlayingAudio,
  isRecording,
  emotionConfig,
  drawerOpenRef,
  onTelemetryUpdate,
  lastUserEmotion,
  studyMode
}) => {
  // Local real-time states inside LeftPanel
  const [detectedEmotion, setDetectedEmotion] = useState('Neutral');
  const [confidenceScore, setConfidenceScore] = useState(82);
  const [focusLevel, setFocusLevel] = useState(90);
  const [engagementScore, setEngagementScore] = useState(78);

  // Sync to parent history load
  useEffect(() => {
    if (lastUserEmotion && !telemetryRef.current?.isOverridden) {
      setDetectedEmotion(lastUserEmotion);
    }
  }, [lastUserEmotion]);

  const handleTelemetryUpdate = useCallback((data) => {
    if (data.isDistractedAlert) {
      if (onTelemetryUpdate) {
        onTelemetryUpdate(data);
      }
      return;
    }

    // 1. Instantly update shared telemetryRef
    telemetryRef.current = {
      emotion: data.emotion,
      focus: data.focus,
      engagement: data.engagement
    };

    // 2. Update local state for LeftPanel visualizations
    setDetectedEmotion(data.emotion);
    setConfidenceScore(data.confidence);
    setFocusLevel(data.focus);
    setEngagementScore(data.engagement);

    // 3. Parent state update (onTelemetryUpdate) is called to keep parent updated!
    if (drawerOpenRef.current || data.isManualOverride) {
      onTelemetryUpdate(data);
    }
  }, [telemetryRef, drawerOpenRef, onTelemetryUpdate]);

  return (
    <div className="lg:col-span-1 flex flex-col gap-6 lg:h-full lg:overflow-y-auto pr-1 scrollbar-thin shrink-0">
      {/* Tutor Avatar Interface */}
      <TutorAvatar 
        detectedEmotion={detectedEmotion} 
        isPlayingAudio={isPlayingAudio} 
        isRecording={isRecording} 
        emotionConfig={emotionConfig} 
      />

      {/* Live Scanned Emotion HUD Component (Webcam re-renders isolated inside) */}
      <WebcamHUD 
        onTelemetryUpdate={handleTelemetryUpdate}
        telemetryRef={telemetryRef}
        emotionConfig={emotionConfig}
        studyMode={studyMode}
      />

      {/* Neural Adaptation Info */}
      <NeuralAdaptationMatrix 
        detectedEmotion={detectedEmotion}
        confidenceScore={confidenceScore}
        activeStrategy={activeStrategy}
        mastery={mastery}
        emotionConfig={emotionConfig}
      />

      {/* Achievements & Streak HUD */}
      <StreakAchievements 
        focusLevel={focusLevel}
        mastery={mastery}
        detectedEmotion={detectedEmotion}
      />
    </div>
  );
});

const Tutor = () => {
  const { user } = useAuth();
  
  // Dialog logs
  const [messages, setMessages] = useState([]);
  const [textInput, setTextInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [activeStrategy, setActiveStrategy] = useState('Standard Pedagogical Coaching');
  const [lastUserEmotion, setLastUserEmotion] = useState('Neutral');
  const [mastery, setMastery] = useState(25);
  
  // Audio state
  const [isRecording, setIsRecording] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [muteTTS, setMuteTTS] = useState(false);
  const [activeSpeakingText, setActiveSpeakingText] = useState(null);
  const [studyMode, setStudyMode] = useState('Focus Mode');
  const [quizOpen, setQuizOpen] = useState(false);

  // Custom HUD and drawer states
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [thinkingIndex, setThinkingIndex] = useState(0);
  const [deletedMessages, setDeletedMessages] = useState([]);
  const [deletedDrawerOpen, setDeletedDrawerOpen] = useState(false);
  const [selectedFileForAnalysis, setSelectedFileForAnalysis] = useState(null);
  const [analysisModalOpen, setAnalysisModalOpen] = useState(false);

  // File upload and drag-and-drop states
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [filesDrawerOpen, setFilesDrawerOpen] = useState(false);
  const [activeAttachment, setActiveAttachment] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);

  const loadRecentFiles = useCallback(async () => {
    try {
      const files = await filesAPI.getRecent();
      setUploadedFiles(files);
    } catch (err) {
      console.error("Failed to load recent files:", err);
    }
  }, []);

  useEffect(() => {
    loadRecentFiles();
  }, [loadRecentFiles]);

  const handleFileUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    setUploadProgress(0);
    try {
      const data = await filesAPI.uploadFile(file, (progress) => {
        setUploadProgress(progress);
      });
      if (data && data.success) {
        setActiveAttachment(data.file);
        loadRecentFiles();
      }
    } catch (err) {
      alert(err.message || "Failed to upload file");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleFileDelete = async (fileId) => {
    if (!window.confirm("Are you sure you want to permanently delete this file? This will remove its indexed content from Sentira AI.")) return;
    try {
      await filesAPI.deleteFile(fileId);
      setUploadedFiles(prev => prev.filter(f => f._id !== fileId));
      if (activeAttachment && (activeAttachment.id === fileId || activeAttachment._id === fileId)) {
        setActiveAttachment(null);
      }
    } catch (err) {
      alert("Failed to delete file: " + err.message);
    }
  };

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  }, []);

  // HUD telemetry state (for drawer view)
  const [hudTelemetry, setHudTelemetry] = useState({
    emotion: 'Neutral',
    confidence: 82,
    focus: 90,
    engagement: 78,
    emotionHistory: []
  });

  const drawerOpenRef = useRef(false);
  useEffect(() => {
    drawerOpenRef.current = drawerOpen;
  }, [drawerOpen]);

  // Render isolation Refs to hold volatile values for stable callbacks
  const textInputRef = useRef(textInput);
  const muteTTSRef = useRef(muteTTS);

  useEffect(() => {
    textInputRef.current = textInput;
  }, [textInput]);

  useEffect(() => {
    muteTTSRef.current = muteTTS;
  }, [muteTTS]);

  // Synchronous telemetry ref for message submissions
  const telemetryRef = useRef({ emotion: 'Neutral', focus: 90, engagement: 78 });
  
  // MediaRecorder and Audio playback refs
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const activeAudioRef = useRef(null);
  const ttsPlayingRef = useRef(false);

  // Scroll tracking refs
  const chatBottomRef = useRef(null);
  const chatContainerRef = useRef(null);
  
  const streamingTextRef = useRef('');

  // Request Queue & Debouncer Refs
  const requestQueue = useRef([]);
  const isProcessingQueue = useRef(false);
  const lastProcessedRequest = useRef('');

  const isNearBottomRef = useRef(true);

  const handleScroll = useCallback(() => {
    const container = chatContainerRef.current;
    if (!container) return;
    const threshold = 120; // 120px threshold
    const distanceToBottom = container.scrollHeight - container.clientHeight - container.scrollTop;
    isNearBottomRef.current = distanceToBottom < threshold;
  }, []);

  const scrollToBottom = useCallback((force = false, smooth = false) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const container = chatContainerRef.current;
        if (!container) return;
        if (force || isNearBottomRef.current) {
          container.scrollTo({
            top: container.scrollHeight,
            behavior: smooth ? 'smooth' : 'auto'
          });
        }
      });
    });
  }, []);

  const loadDeletedHistory = useCallback(async () => {
    try {
      const deletedLogs = await tutorAPI.getDeletedHistory();
      setDeletedMessages(deletedLogs);
    } catch (err) {
      console.error("Failed to load deleted history logs:", err);
    }
  }, []);

  useEffect(() => {
    if (deletedDrawerOpen) {
      loadDeletedHistory();
    }
  }, [deletedDrawerOpen, loadDeletedHistory]);

  const handleRestoreSingle = useCallback(async (msgId) => {
    try {
      setLoading(true);
      await tutorAPI.restoreHistory([msgId]);
      setDeletedMessages(prev => prev.filter(m => m._id !== msgId));
      
      const history = await tutorAPI.getHistory();
      if (history.length > 0) {
        setMessages(history);
      } else {
        setMessages([
          {
            role: 'assistant',
            text: `Hello there! I'm **Sentira AI**, your AI Voice Tutor. Today, we're exploring **${user?.profile?.subject || 'Science & Tech'}**. Tap the microphone button or type below to share your thoughts, and let's discover something amazing!`,
            strategy: 'Initial Welcome Greeting',
            timestamp: new Date()
          }
        ]);
      }
    } catch (err) {
      console.error("Failed to restore message:", err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  const handleRestoreAll = useCallback(async () => {
    try {
      setLoading(true);
      await tutorAPI.restoreHistory([]);
      setDeletedMessages([]);
      setDeletedDrawerOpen(false);
      
      const history = await tutorAPI.getHistory();
      if (history.length > 0) {
        setMessages(history);
        setTimeout(() => {
          scrollToBottom(true, true);
        }, 100);
      }
    } catch (err) {
      console.error("Failed to restore all history:", err);
    } finally {
      setLoading(false);
    }
  }, [scrollToBottom]);

  const handleSoftDeleteMessage = useCallback(async (msgId) => {
    if (!window.confirm("Move this message to Recently Deleted?")) return;
    try {
      await tutorAPI.deleteSingleMessage(msgId);
      setMessages(prev => prev.filter(m => m._id !== msgId));
    } catch (err) {
      console.error("Failed to soft delete message:", err);
    }
  }, []);

  // Load chat logs on mount
  useEffect(() => {
    const loadHistory = async () => {
      try {
        const history = await tutorAPI.getHistory();
        if (history.length > 0) {
          setMessages(history);
          const assistantMsgs = history.filter(m => m.role === 'assistant');
          const userMsgs = history.filter(m => m.role === 'user');
          if (assistantMsgs.length > 0) {
            setActiveStrategy(assistantMsgs[assistantMsgs.length - 1].strategy || 'Active coaching');
          }
          if (userMsgs.length > 0) {
            const lastUserMsg = userMsgs[userMsgs.length - 1];
            const lastEm = lastUserMsg.faceEmotion || lastUserMsg.emotion || 'Neutral';
            setLastUserEmotion(lastEm);
            telemetryRef.current.emotion = lastEm;
          }
          // Force scroll to bottom on entry load
          setTimeout(() => {
            scrollToBottom(true, false);
          }, 100);
        } else {
          setMessages([
            {
              role: 'assistant',
              text: `Hello there! I'm **Sentira AI**, your AI Voice Tutor. Today, we're exploring **${user?.profile?.subject || 'Science & Tech'}**. Tap the microphone button or type below to share your thoughts, and let's discover something amazing!`,
              strategy: 'Initial Welcome Greeting',
              timestamp: new Date()
            }
          ]);
        }
      } catch (err) {
        console.error("Failed to load chat history logs:", err);
      }
    };
    loadHistory();
  }, [user, scrollToBottom]);

  // Force scroll on new message submission or loading state transitions
  useEffect(() => {
    scrollToBottom(true, true);
  }, [loading, scrollToBottom]);


  // Cycle high-tech thinking phrases when loading state is true
  useEffect(() => {
    if (!loading) return;
    setThinkingIndex(0);
    const interval = setInterval(() => {
      setThinkingIndex(prev => (prev + 1) % thinkingPhrases.length);
    }, 2500);

    return () => clearInterval(interval);
  }, [loading]);

  const cleanTextForTTS = (text) => {
    if (!text) return "";
    // Remove markdown code blocks
    let cleaned = text.replace(/```[\s\S]*?```/g, '');
    // Remove inline code backticks
    cleaned = cleaned.replace(/`([^`]+)`/g, '$1');
    // Remove formatting characters like asterisks, hashes, underscores, dashes, tildes
    cleaned = cleaned.replace(/[*_#\-~]/g, ' ');
    // Remove link labels & urls
    cleaned = cleaned.replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1');
    // Normalize spaces and newlines
    cleaned = cleaned.replace(/\s+/g, ' ');
    return cleaned.trim();
  };

  const detectLanguage = (text) => {
    if (/[\u0C00-\u0C7F]/.test(text)) return 'te'; // Telugu
    if (/[\u0900-\u097F]/.test(text)) return 'hi'; // Hindi
    if (/[\u0B80-\u0BFF]/.test(text)) return 'ta'; // Tamil
    if (/[\u0C80-\u0CFF]/.test(text)) return 'kn'; // Kannada
    if (/[\u0D00-\u0D7F]/.test(text)) return 'ml'; // Malayalam
    if (/[\u0980-\u09FF]/.test(text)) return 'bn'; // Bengali
    if (/[\u0600-\u06FF]/.test(text)) return 'ar'; // Arabic
    if (/[\u4E00-\u9FFF]/.test(text)) return 'zh'; // Chinese
    if (/[\u3040-\u30FF\u31F0-\u31FF]/.test(text)) return 'ja'; // Japanese
    if (/[\uAC00-\uD7AF]/.test(text)) return 'ko'; // Korean
    if (/[\u0400-\u04FF]/.test(text)) return 'ru'; // Russian

    const lower = text.toLowerCase();
    const words = lower.split(/\s+/);
    
    const spanishWords = ['el', 'la', 'los', 'las', 'un', 'una', 'y', 'en', 'que', 'es', 'del', 'al', 'con', 'por', 'para', 'como'];
    const frenchWords = ['le', 'la', 'les', 'un', 'une', 'et', 'en', 'que', 'est', 'du', 'au', 'avec', 'pour', 'dans', 'comme'];
    const germanWords = ['der', 'die', 'das', 'ein', 'eine', 'und', 'in', 'ist', 'von', 'zu', 'mit', 'für', 'den', 'dem', 'des'];
    
    if (words.some(w => spanishWords.includes(w))) return 'es';
    if (words.some(w => frenchWords.includes(w))) return 'fr';
    if (words.some(w => germanWords.includes(w))) return 'de';

    return 'en';
  };

  const runWebSpeechTTS = (text) => {
    if (!('speechSynthesis' in window)) return;
    if (muteTTSRef.current) return;
    
    const cleanText = cleanTextForTTS(text);
    if (!cleanText) return;
    
    setIsPlayingAudio(true);
    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    const voices = window.speechSynthesis.getVoices();
    const detectedLang = detectLanguage(cleanText);
    
    // Filter matching voices
    let langVoices = voices.filter(v => v.lang.toLowerCase() === detectedLang.toLowerCase() || 
                                         v.lang.toLowerCase().startsWith(detectedLang.toLowerCase() + '-'));
                                         
    // Sort to prioritize natural, online and high-quality voice modules
    langVoices.sort((a, b) => {
      const aName = a.name.toLowerCase();
      const bName = b.name.toLowerCase();
      const aScore = (aName.includes('natural') ? 15 : 0) + 
                     (aName.includes('online') ? 10 : 0) + 
                     (aName.includes('google') ? 8 : 0) +
                     (aName.includes('neural') ? 12 : 0) +
                     (a.localService === false ? 3 : 0);
      const bScore = (bName.includes('natural') ? 15 : 0) + 
                     (bName.includes('online') ? 10 : 0) + 
                     (bName.includes('google') ? 8 : 0) +
                     (bName.includes('neural') ? 12 : 0) +
                     (b.localService === false ? 3 : 0);
      return bScore - aScore;
    });
    
    let selectedVoice = langVoices[0];
    
    if (detectedLang === 'en' && !selectedVoice) {
      selectedVoice = voices.find(v => v.lang.includes('en') && v.name.includes('Google')) || 
                      voices.find(v => v.lang.includes('en')) || 
                      voices[0];
    }

    if (!selectedVoice) {
      selectedVoice = voices.find(v => v.lang.includes('en') && v.name.includes('Google')) || 
                      voices.find(v => v.lang.includes('en')) || 
                      voices[0];
    }
    
    if (selectedVoice) {
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice.lang;
      console.log(`Web Speech Backup: selected realistic voice ${selectedVoice.name} (${selectedVoice.lang})`);
    }
    
    const currentEmotion = telemetryRef.current.emotion || 'Neutral';
    if (currentEmotion === 'Confused' || currentEmotion === 'Frustrated' || currentEmotion === 'Sad' || currentEmotion === 'Angry') {
      utterance.rate = 0.80;
    } else if (currentEmotion === 'Tired') {
      utterance.rate = 1.15;
    } else {
      utterance.rate = 1.0;
    }
    
    utterance.onend = () => {
      setIsPlayingAudio(false);
      setActiveSpeakingText(null);
    };
    utterance.onerror = (e) => {
      console.error("Web Speech Utterance error:", e);
      setIsPlayingAudio(false);
      setActiveSpeakingText(null);
    };

    window.speechSynthesis.speak(utterance);
  };

  const playGoogleTTS = useCallback((text, lang) => {
    if (muteTTSRef.current) return;
    
    // Set active playing state flag
    ttsPlayingRef.current = true;
    setIsPlayingAudio(true);
    
    const cleanText = cleanTextForTTS(text);
    if (!cleanText) {
      setIsPlayingAudio(false);
      setActiveSpeakingText(null);
      return;
    }
    
    // Split text into chunks of max 180 characters to fit Google Translate URL limit
    const chunks = [];
    const sentences = cleanText.split(/([.!?]+|\n+)/);
    let currentChunk = "";
    
    for (const part of sentences) {
      if (!part.trim()) continue;
      if ((currentChunk + " " + part).length > 180) {
        if (currentChunk) chunks.push(currentChunk.trim());
        currentChunk = part;
      } else {
        currentChunk = currentChunk ? currentChunk + " " + part : part;
      }
    }
    if (currentChunk) chunks.push(currentChunk.trim());
    
    if (chunks.length === 0) {
      setIsPlayingAudio(false);
      setActiveSpeakingText(null);
      return;
    }
    
    let currentIdx = 0;
    
    const playNextChunk = () => {
      // If user hit stop or mute, immediately abort
      if (!ttsPlayingRef.current) {
        setIsPlayingAudio(false);
        setActiveSpeakingText(null);
        return;
      }
      
      if (currentIdx >= chunks.length) {
        setIsPlayingAudio(false);
        setActiveSpeakingText(null);
        return;
      }
      
      const chunkText = chunks[currentIdx];
      const audioUrl = tutorAPI.getSpeechUrl(chunkText, lang);
      
      const audio = new Audio(audioUrl);
      activeAudioRef.current = audio;
      
      audio.onended = () => {
        currentIdx++;
        playNextChunk();
      };
      
      audio.onerror = (e) => {
        if (!ttsPlayingRef.current || muteTTSRef.current) return;
        console.error("Google TTS chunk error, falling back to Web Speech Synthesis", e);
        const remainder = chunks.slice(currentIdx).join(" ");
        runWebSpeechTTS(remainder);
      };
      
      // Control rate based on emotion
      const currentEmotion = telemetryRef.current.emotion || 'Neutral';
      if (currentEmotion === 'Confused' || currentEmotion === 'Frustrated' || currentEmotion === 'Sad' || currentEmotion === 'Angry') {
        audio.playbackRate = 0.88;
      } else if (currentEmotion === 'Tired') {
        audio.playbackRate = 1.12;
      } else {
        audio.playbackRate = 1.0;
      }
      
      audio.play().catch(err => {
        if (!ttsPlayingRef.current || muteTTSRef.current) return;
        console.error("Audio playback startup error, falling back to Web Speech Synthesis", err);
        const remainder = chunks.slice(currentIdx).join(" ");
        runWebSpeechTTS(remainder);
      });
    };
    
    playNextChunk();
  }, []);

  const speakText = useCallback((text, base64Audio = null) => {
    if (muteTTSRef.current) return;

    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
    }
    window.speechSynthesis.cancel();
    ttsPlayingRef.current = false; // Reset previous player runs

    setActiveSpeakingText(text);

    if (base64Audio) {
      try {
        setIsPlayingAudio(true);
        const audioUrl = `data:audio/mp3;base64,${base64Audio}`;
        const audio = new Audio(audioUrl);
        activeAudioRef.current = audio;
        
        audio.onended = () => {
          setIsPlayingAudio(false);
          setActiveSpeakingText(null);
        };
        audio.onerror = () => {
          if (muteTTSRef.current) return;
          console.error("OpenAI TTS audio error, falling back to realistic Google TTS");
          const lang = detectLanguage(text);
          playGoogleTTS(text, lang);
        };
        
        audio.play().catch(err => {
          console.error("OpenAI TTS play error:", err);
        });
      } catch (err) {
        console.error("Failed base64 audio playback, using realistic Google TTS fallback", err);
        const lang = detectLanguage(text);
        playGoogleTTS(text, lang);
      }
    } else {
      const lang = detectLanguage(text);
      playGoogleTTS(text, lang);
    }
  }, [playGoogleTTS]);

  const stopPlayback = useCallback(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
    }
    window.speechSynthesis.cancel();
    ttsPlayingRef.current = false; // Prevent playing the next chunk!
    setIsPlayingAudio(false);
    setActiveSpeakingText(null);
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMute = !muteTTS;
    setMuteTTS(nextMute);
    muteTTSRef.current = nextMute;
    if (nextMute) {
      stopPlayback();
    } else {
      // Find the latest completed assistant message and trigger speakText
      const assistantMessages = messages.filter(m => m.role === 'assistant' && !m.isStreaming);
      if (assistantMessages.length > 0) {
        const lastAssistantMsg = assistantMessages[assistantMessages.length - 1];
        speakText(lastAssistantMsg.text);
      }
    }
  }, [muteTTS, messages, stopPlayback, speakText]);

  const lastDistractionAlertRef = useRef(0);

  const handleDistractionDetected = useCallback(() => {
    const now = Date.now();
    // Throttle distraction alerts to once every 45 seconds to prevent spam
    if (now - lastDistractionAlertRef.current < 45000) return;
    lastDistractionAlertRef.current = now;

    const promptText = "You seem a bit distracted. Would you like to take a quick active revision break, or should we review a different concept?";
    
    const distractionMessageObj = {
      role: 'assistant',
      text: `⚠️ **Neural link telemetry alert:** You seem a bit distracted. Would you like to take a quick active revision break, or should we review a different concept?`,
      strategy: 'Attention tracking alert',
      timestamp: new Date(),
      animate: true
    };
    
    setMessages(prev => [...prev, distractionMessageObj]);
    speakText(promptText);
  }, [speakText]);

  // Callback to sync real-time biometrics from isolated child to parent
  const handleTelemetryUpdate = useCallback((data) => {
    if (data.isDistractedAlert) {
      handleDistractionDetected();
      return;
    }
    // Keep HUD metrics in state for the Collapsible drawer
    setHudTelemetry(data);

    // Ensure parent's lastUserEmotion state matches manual simulation overrides
    if (data.isManualOverride && data.emotion) {
      setLastUserEmotion(data.emotion);
    }
  }, [handleDistractionDetected]);

  // Scroll instantly (without smooth animation cue buildup) during message additions or stream ticks
  useEffect(() => {
    scrollToBottom(false, false);
  }, [messages, scrollToBottom]);

  const translateError = (errorStr) => {
    const errLower = (errorStr || "").toLowerCase();
    if (errLower.includes('429') || errLower.includes('rate_limit') || errLower.includes('rate limit') || errLower.includes('quota') || errLower.includes('tpm') || errLower.includes('rpm')) {
      return "AI is currently handling many requests. Retrying...";
    }
    if (errLower.includes('timeout') || errLower.includes('abort') || errLower.includes('delay') || errLower.includes('took too long') || errLower.includes('deadline')) {
      return "Response is taking longer than expected...";
    }
    return "Temporary AI service issue. Please try again.";
  };

  const processQueue = async () => {
    if (isProcessingQueue.current) return;
    if (requestQueue.current.length === 0) return;

    isProcessingQueue.current = true;
    const task = requestQueue.current.shift();

    try {
      if (task.type === 'text') {
        await executeTextChatMessage(task.query, task.emotion, task.focus, task.engagement, task.fileId, task.fileName, task.fileType);
      }
    } catch (err) {
      console.error("Queue worker execution error:", err);
    } finally {
      setTimeout(() => {
        isProcessingQueue.current = false;
        processQueue();
      }, 800);
    }
  };

  // Text submit handler has perfectly stable reference using textInputRef, keeping InputBar static
  const handleTextSubmit = useCallback(async (e) => {
    if (e) e.preventDefault();
    const query = textInputRef.current.trim();
    if (!query) return;

    setTextInput('');

    if (query === lastProcessedRequest.current) {
      console.warn("Blocked duplicate identical request:", query);
      return;
    }
    lastProcessedRequest.current = query;

    // Fast-scroll on submit
    setTimeout(() => scrollToBottom(true, true), 20);

    const telemetry = telemetryRef.current;
    const activeAttachmentId = activeAttachment ? (activeAttachment.id || activeAttachment._id) : null;
    const activeAttachmentName = activeAttachment ? activeAttachment.originalName : null;
    const activeAttachmentType = activeAttachment ? activeAttachment.fileType : null;

    requestQueue.current.push({
      type: 'text',
      query,
      emotion: telemetry.emotion,
      focus: telemetry.focus,
      engagement: telemetry.engagement,
      fileId: activeAttachmentId,
      fileName: activeAttachmentName,
      fileType: activeAttachmentType
    });

    setActiveAttachment(null);
    processQueue();
  }, [scrollToBottom, activeAttachment]);

  const executeTextChatMessage = async (query, targetEmotion, targetFocus, targetEngagement, fileId = null, fileName = null, fileType = null) => {
    setLoading(true);
    setIsStreaming(true);
    stopPlayback();
    streamingTextRef.current = '';

    const userMessageObj = {
      role: 'user',
      text: query,
      emotion: targetEmotion,
      faceEmotion: targetEmotion,
      textSentiment: 'Analyzing...',
      timestamp: new Date(),
      fileId,
      fileName,
      fileType
    };
    setMessages(prev => [...prev, userMessageObj]);

    setMessages(prev => [...prev, {
      role: 'assistant',
      text: '',
      strategy: '',
      timestamp: new Date(),
      isStreaming: true
    }]);

    try {
      await tutorAPI.streamChatMessage(
        query,
        targetEmotion,
        targetFocus,
        targetEngagement,
        fileId,
        studyMode,
        (tokenContent) => {
          if (typeof tokenContent === 'string') {
            streamingTextRef.current += tokenContent;
            setMessages(prev => {
              const updated = [...prev];
              const lastIdx = updated.length - 1;
              if (lastIdx >= 0 && updated[lastIdx].isStreaming) {
                updated[lastIdx] = { ...updated[lastIdx], text: streamingTextRef.current };
              }
              return updated;
            });
          }
        },
        (meta) => {
          const rawEm = meta.faceEmotion || meta.emotion;
          const resolvedEm = rawEm === 'Surprise' ? 'Surprised' : rawEm;
          if (resolvedEm && !telemetryRef.current?.isOverridden) {
            setLastUserEmotion(resolvedEm);
            telemetryRef.current.emotion = resolvedEm;
          }
          setActiveStrategy(meta.strategy);
          setMessages(prev => {
            const updated = [...prev];
            const userMsgIdx = updated.length - 2;
            if (userMsgIdx >= 0 && updated[userMsgIdx].role === 'user') {
              updated[userMsgIdx] = { 
                ...updated[userMsgIdx], 
                faceEmotion: meta.faceEmotion || meta.emotion, 
                textSentiment: meta.textSentiment,
                textConfidence: meta.textConfidence
              };
            }
            const lastIdx = updated.length - 1;
            if (lastIdx >= 0 && updated[lastIdx].isStreaming) {
              updated[lastIdx] = { ...updated[lastIdx], strategy: meta.strategy };
            }
            return updated;
          });
          setLoading(false);
        },
        () => {
          setIsStreaming(false);
          setMessages(prev => {
            const updated = [...prev];
            const lastIdx = updated.length - 1;
            if (lastIdx >= 0 && updated[lastIdx].isStreaming) {
              updated[lastIdx] = { ...updated[lastIdx], isStreaming: false };
            }
            return updated;
          });
          if (streamingTextRef.current) {
            speakText(streamingTextRef.current);
          }
        },
        (errorMsg) => {
          console.error('Stream error:', errorMsg);
          setIsStreaming(false);
          setLoading(false);
          const translated = translateError(errorMsg);
          setMessages(prev => {
            const updated = [...prev];
            const lastIdx = updated.length - 1;
            if (lastIdx >= 0 && updated[lastIdx].isStreaming) {
              updated[lastIdx] = {
                ...updated[lastIdx],
                text: translated,
                isStreaming: false
              };
            }
            return updated;
          });
        }
      );
    } catch (err) {
      console.error(err);
      setIsStreaming(false);
      setLoading(false);
      const translated = translateError(err.message);
      setMessages(prev => [...prev, {
        role: 'assistant',
        text: translated,
        timestamp: new Date()
      }]);
    } finally {
      setLoading(false);
      lastProcessedRequest.current = '';
    }
  };

  const startRecording = useCallback(async () => {
    stopPlayback();
    audioChunksRef.current = [];
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        } 
      });
      
      let options = {};
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        if (MediaRecorder.isTypeSupported('audio/webm')) {
          options = { mimeType: 'audio/webm' };
        } else if (MediaRecorder.isTypeSupported('audio/ogg')) {
          options = { mimeType: 'audio/ogg' };
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          options = { mimeType: 'audio/mp4' };
        } else if (MediaRecorder.isTypeSupported('audio/wav')) {
          options = { mimeType: 'audio/wav' };
        }
      }
      
      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        
        stream.getTracks().forEach(track => track.stop());
        
        setLoading(true);
        try {
          const telemetry = telemetryRef.current;
          const data = await tutorAPI.sendVoiceMessage(audioBlob, telemetry.emotion, telemetry.focus, telemetry.engagement, studyMode);
          
          const rawEm = data.faceEmotion || data.emotion;
          const resolvedEm = rawEm === 'Surprise' ? 'Surprised' : rawEm;
          if (resolvedEm && !telemetryRef.current?.isOverridden) {
            setLastUserEmotion(resolvedEm);
            telemetryRef.current.emotion = resolvedEm;
          }
          setActiveStrategy(data.strategy);
          setMastery(data.masteryLevel);

          setMessages(prev => [
            ...prev,
            {
              role: 'user',
              text: data.userText,
              emotion: data.emotion,
              faceEmotion: data.faceEmotion || data.emotion,
              textSentiment: data.textSentiment || 'Neutral',
              timestamp: new Date()
            },
            {
              role: 'assistant',
              text: data.replyText,
              strategy: data.strategy,
              timestamp: new Date(),
              animate: true
            }
          ]);

          speakText(data.replyText, data.audioBase64);
        } catch (err) {
          console.error("Recording processing failure:", err);
          const errorMsg = err.message || "";
          const isNetworkOrLLMError = errorMsg.includes('429') || errorMsg.includes('503') || errorMsg.includes('500') || errorMsg.includes('timeout') || errorMsg.includes('rate limit');
          const errMsg = isNetworkOrLLMError ? translateError(errorMsg) : "My apologies, I had trouble hearing that clearly. Could you try speaking again, or type your response below?";
          setMessages(prev => [...prev, {
            role: 'assistant',
            text: errMsg,
            timestamp: new Date()
          }]);
        } finally {
          setLoading(false);
        }
      };

      mediaRecorder.start(200);
      setIsRecording(true);

    } catch (err) {
      console.error("Microphone access/recorder initialization failed:", err);
      // Differentiate between permission issues and initialization errors
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        alert("Microphone permission denied. Please allow microphone access in your browser settings to use voice tutoring!");
      } else {
        alert("Audio recorder initialization failed. Your browser may not support media recording, or another app is using the mic: " + err.message);
      }
    }
  }, [speakText]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  }, [isRecording]);

  const handleActionClick = useCallback((action) => {
    if (action === 'syllabus') {
      setTextInput(`Explain the core syllabus concept outline for ${user?.profile?.subject || 'Science & Tech'} and ask me a follow-up question!`);
      setTimeout(() => {
        const inputEl = document.querySelector('input[placeholder*="Type your answer"]');
        if (inputEl) inputEl.focus();
      }, 50);
    } else if (action === 'quiz') {
      setQuizOpen(true);
    } else if (action === 'file') {
      setFilesDrawerOpen(true);
    } else if (action === 'voice') {
      startRecording();
    }
  }, [user, startRecording]);

  const handleClearHistory = useCallback(async () => {
    if (!window.confirm("Are you sure you want to clear your current chat logs? This will reset Sentira AI's active session history. (Deleted messages can be restored from the Recently Deleted bin).")) return;
    
    try {
      await tutorAPI.clearHistory();
      setMessages([
        {
          role: 'assistant',
          text: `Neural link reset. Hello student, let's restart our conversation in **${user?.profile?.subject || 'Science & Tech'}**. What shall we discover first?`,
          strategy: 'Session reset greeting',
          timestamp: new Date()
        }
      ]);
      setLastUserEmotion('Neutral');
      telemetryRef.current.emotion = 'Neutral';
      setActiveStrategy('Pedagogical standard initialization');
      setMastery(10);
      
      if (deletedDrawerOpen) {
        loadDeletedHistory();
      }
    } catch (err) {
      console.error(err);
    }
  }, [user, deletedDrawerOpen, loadDeletedHistory]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-4 grid grid-cols-1 lg:grid-cols-4 gap-6 lg:h-[calc(100vh-96px)] lg:items-stretch lg:overflow-hidden min-h-[calc(100vh-100px)] items-start">
      
      {/* Left panel: Tutor avatar visualization & stats metrics (ISOLATED SIBLING) */}
      <LeftPanel
        telemetryRef={telemetryRef}
        activeStrategy={activeStrategy}
        mastery={mastery}
        isPlayingAudio={isPlayingAudio}
        isRecording={isRecording}
        emotionConfig={emotionConfig}
        drawerOpenRef={drawerOpenRef}
        onTelemetryUpdate={handleTelemetryUpdate}
        lastUserEmotion={lastUserEmotion}
        studyMode={studyMode}
      />

      {/* Right panel: Dialogue transcription and messaging inputs (LOCKED CHAT WRAPPER) */}
      <div 
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        className="lg:col-span-3 flex flex-col glass-panel rounded-3xl border border-white/10 overflow-hidden shadow-2xl relative lg:h-full h-[680px]"
      >
        {/* Drag and Drop visual overlay */}
        {dragActive && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex flex-col items-center justify-center border-2 border-dashed border-cyan-500/50 rounded-3xl m-3 pointer-events-none animate-fade-in">
            <UploadCloud className="w-16 h-16 text-cyan-400 animate-bounce mb-3" />
            <span className="text-sm font-extrabold text-slate-200">Drag & Drop to Index File</span>
            <span className="text-xs text-slate-500 mt-1">Supports PDF, DOCX, Images, CSV, PPT, Code and TXT</span>
          </div>
        )}

        {/* Tutor Title Area (Fixed) */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-slate-900/20 backdrop-blur-md shrink-0 h-[64px]">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-indigo-400" />
              <h2 className="font-extrabold text-sm tracking-wider text-slate-200 uppercase font-sans">
                TUTORIAL SESSION: <span className="text-indigo-400">{user?.profile?.subject || 'Science & Tech'}</span>
              </h2>
            </div>

            {/* Futuristic glassmorphic study mode selector */}
            <div className="relative animate-fade-in">
              <select
                value={studyMode}
                onChange={(e) => setStudyMode(e.target.value)}
                className="bg-slate-950/60 border border-white/10 text-xs text-indigo-400 font-extrabold px-3 py-1.5 rounded-xl outline-none hover:border-indigo-500/40 hover:bg-slate-900/80 transition-all cursor-pointer shadow-md tracking-tight uppercase"
              >
                <option value="Focus Mode" className="bg-slate-950 text-slate-300">🎯 Focus Mode</option>
                <option value="Exam Mode" className="bg-slate-950 text-slate-300">📝 Exam Mode</option>
                <option value="Interview Prep Mode" className="bg-slate-950 text-slate-300">👔 Interview Prep</option>
                <option value="Coding Mode" className="bg-slate-950 text-slate-300">💻 Coding Mode</option>
                <option value="Quick Revision Mode" className="bg-slate-950 text-slate-300">⚡ Quick Revision</option>
              </select>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {/* Contextually Indexed Uploads Drawer Toggle */}
            <button
              onClick={() => {
                setFilesDrawerOpen(!filesDrawerOpen);
                setDrawerOpen(false);
                setHistoryDrawerOpen(false);
                setDeletedDrawerOpen(false);
              }}
              className={`p-2 rounded-xl border transition-all cursor-pointer ${filesDrawerOpen ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20 shadow shadow-cyan-500/20' : 'border-white/5 text-slate-400 hover:text-slate-200 hover:bg-white/5'}`}
              title="Contextually Indexed Uploads"
            >
              <UploadCloud className="w-4 h-4" />
            </button>

            {/* Session Telemetry Drawer Toggle */}
            <button
              onClick={() => {
                setDrawerOpen(!drawerOpen);
                setHistoryDrawerOpen(false);
                setDeletedDrawerOpen(false);
                setFilesDrawerOpen(false);
              }}
              className={`p-2 rounded-xl border transition-all cursor-pointer ${drawerOpen ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20 shadow shadow-cyan-500/20' : 'border-white/5 text-slate-400 hover:text-slate-200 hover:bg-white/5'}`}
              title="Session Telemetry Drawer"
            >
              <Activity className="w-4 h-4" />
            </button>

            {/* Chat History Drawer Toggle */}
            <button
              onClick={() => {
                setHistoryDrawerOpen(!historyDrawerOpen);
                setDrawerOpen(false);
                setDeletedDrawerOpen(false);
                setFilesDrawerOpen(false);
              }}
              className={`p-2 rounded-xl border transition-all cursor-pointer ${historyDrawerOpen ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20 shadow shadow-indigo-500/20' : 'border-white/5 text-slate-400 hover:text-slate-200 hover:bg-white/5'}`}
              title="Chat History Logs"
            >
              <History className="w-4 h-4" />
            </button>

            {/* Recently Deleted Drawer Toggle */}
            <button
              onClick={() => {
                setDeletedDrawerOpen(!deletedDrawerOpen);
                setDrawerOpen(false);
                setHistoryDrawerOpen(false);
                setFilesDrawerOpen(false);
              }}
              className={`p-2 rounded-xl border transition-all cursor-pointer ${deletedDrawerOpen ? 'bg-amber-500/10 text-amber-300 border-amber-500/20 shadow shadow-amber-500/20' : 'border-white/5 text-slate-400 hover:text-slate-200 hover:bg-white/5'}`}
              title="Recently Deleted Recovery Bin"
            >
              <Archive className="w-4 h-4" />
            </button>

            {/* Mute speaker */}
            <button
              onClick={handleToggleMute}
              className={`p-2 rounded-xl border transition-all cursor-pointer ${muteTTS ? 'bg-red-500/10 text-red-400 border-red-500/20' : 'border-white/5 text-slate-400 hover:text-slate-200 hover:bg-white/5'}`}
              title={muteTTS ? "Unmute explanations" : "Mute explanations"}
            >
              {muteTTS ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {/* Clear history */}
            <button
              onClick={handleClearHistory}
              className="p-2 rounded-xl border border-white/5 text-slate-400 hover:text-red-400 hover:border-red-500/20 hover:bg-red-950/10 transition-all cursor-pointer"
              title="Clear dialogue memory"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Chats Feed Area (Scrollable flexbox takes remaining height, locked strictly) */}
        <ChatFeed 
          messages={messages}
          loading={loading}
          thinkingIndex={thinkingIndex}
          user={user}
          speakText={speakText}
          isPlayingAudio={isPlayingAudio}
          activeSpeakingText={activeSpeakingText}
          stopPlayback={stopPlayback}
          emotionConfig={emotionConfig}
          chatBottomRef={chatBottomRef}
          chatContainerRef={chatContainerRef}
          onDeleteMessage={handleSoftDeleteMessage}
          onActionClick={handleActionClick}
          onScroll={handleScroll}
        />

        {/* Active Audio Speech visualizer waves (Fixed) */}
        <div className="px-6 py-2 border-t border-white/5 bg-slate-950/40 shrink-0 h-[86px] flex items-center justify-center">
          <VoiceWave isRecording={isRecording} isPlaying={isPlayingAudio} />
        </div>

        {/* Input Interactive Triggers bar (Sticky / Fixed) */}
        <ChatInputBar 
          textInput={textInput}
          setTextInput={setTextInput}
          isRecording={isRecording}
          loading={loading}
          handleTextSubmit={handleTextSubmit}
          startRecording={startRecording}
          stopRecording={stopRecording}
          activeAttachment={activeAttachment}
          setActiveAttachment={setActiveAttachment}
          uploading={uploading}
          uploadProgress={uploadProgress}
          handleFileUpload={handleFileUpload}
        />

        {/* Collapsible Session Replay / Telemetry Drawer */}
        <TelemetryDrawer 
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          telemetry={hudTelemetry}
          emotionConfig={emotionConfig}
        />

        {/* Collapsible Chat History Logs Drawer */}
        <ChatHistoryDrawer 
          isOpen={historyDrawerOpen}
          onClose={() => setHistoryDrawerOpen(false)}
          activeMessages={messages}
          onDeleteSingle={handleSoftDeleteMessage}
          loading={loading}
          emotionConfig={emotionConfig}
        />

        {/* Collapsible Recently Deleted Recovery Bin Drawer */}
        <RecentlyDeletedDrawer 
          isOpen={deletedDrawerOpen}
          onClose={() => setDeletedDrawerOpen(false)}
          deletedMessages={deletedMessages}
          onRestoreSingle={handleRestoreSingle}
          onRestoreAll={handleRestoreAll}
          loading={loading}
        />

        {/* Collapsible Contextually Indexed Uploads Drawer */}
        <RecentUploadsDrawer 
          isOpen={filesDrawerOpen}
          onClose={() => setFilesDrawerOpen(false)}
          uploadedFiles={uploadedFiles}
          onDeleteFile={handleFileDelete}
          onViewAnalysis={(file) => {
            setSelectedFileForAnalysis(file);
            setAnalysisModalOpen(true);
          }}
          loading={loading}
        />

        {/* AI Dynamic Quiz Modal Portal */}
        <QuizModal 
          isOpen={quizOpen} 
          onClose={() => setQuizOpen(false)} 
          onQuizComplete={(res) => {
            if (res && typeof res.newMastery === 'number') {
              setMastery(res.newMastery);
            }
          }}
        />

        {/* Multimodal OCR File Analysis Modal */}
        <FileAnalysisModal
          isOpen={analysisModalOpen}
          onClose={() => setAnalysisModalOpen(false)}
          file={selectedFileForAnalysis}
          onAttach={(file) => {
            setActiveAttachment(file);
          }}
        />

      </div>

    </div>
  );
};

export default Tutor;
