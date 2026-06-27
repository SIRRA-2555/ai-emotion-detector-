import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FileText, BookOpen, Lightbulb, HelpCircle, 
  ChevronRight, Calendar, Sparkles, CheckCircle2, 
  PenTool, Eye, CornerDownRight, Paperclip 
} from 'lucide-react';
import GlassCard from './GlassCard';

const FileAnalysisModal = ({ isOpen, onClose, file, onAttach }) => {
  const [activeTab, setActiveTab] = useState('summary'); // 'text', 'summary', 'viva', 'coaching'
  const [vivaAnswers, setVivaAnswers] = useState({});
  const [activeVivaIdx, setActiveVivaIdx] = useState(0);

  if (!isOpen || !file) return null;

  const hasAnalysis = file.analysis && (file.analysis.summary || file.analysis.vivaQuestions?.length > 0);
  const analysis = file.analysis || {};

  const handleVivaAnswerChange = (idx, text) => {
    setVivaAnswers(prev => ({
      ...prev,
      [idx]: text
    }));
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop overlay */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 30 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-4xl h-[650px] bg-slate-900/90 border border-cyan-500/20 rounded-3xl overflow-hidden shadow-[0_0_50px_rgba(6,182,212,0.15)] flex flex-col z-10"
        >
          {/* Neon Top Bar */}
          <div className="h-1.5 w-full bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-600"></div>

          {/* Modal Header */}
          <div className="p-6 border-b border-white/5 bg-slate-950/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shadow-md shadow-cyan-500/5">
                <FileText className="w-6 h-6 animate-pulse" />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-black text-white uppercase tracking-wide truncate max-w-[280px] sm:max-w-md">
                    {file.originalName}
                  </h2>
                  <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 tracking-wider">
                    {file.fileType || 'Doc'}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                  Size: {Math.round(file.fileSize / 1024)} KB • Index Time: {new Date(file.uploadTime || Date.now()).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              {onAttach && (
                <button
                  onClick={() => {
                    onAttach(file);
                    onClose();
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md active:scale-95 cursor-pointer"
                >
                  <Paperclip className="w-4 h-4" />
                  <span>Attach to Chat</span>
                </button>
              )}
              <button
                onClick={onClose}
                className="w-9 h-9 rounded-xl border border-white/5 bg-slate-800/40 hover:bg-slate-800 text-slate-400 hover:text-white transition-all flex items-center justify-center text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Holographic Tabs */}
          <div className="bg-slate-950/20 border-b border-white/5 px-6 py-2 flex gap-1 shrink-0 overflow-x-auto scrollbar-none">
            {[
              { id: 'summary', label: 'Outline Outline', icon: BookOpen, color: 'text-cyan-400' },
              { id: 'text', label: 'Extracted OCR Text', icon: FileText, color: 'text-indigo-400' },
              { id: 'viva', label: 'Viva Oral Board', icon: HelpCircle, color: 'text-purple-400' },
              { id: 'coaching', label: 'Delivery Coaching', icon: Lightbulb, color: 'text-amber-400' }
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl transition-all border shrink-0 cursor-pointer ${
                    isActive 
                      ? 'bg-slate-900 border-cyan-500/40 text-cyan-400 shadow-md shadow-cyan-500/5' 
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/5'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? tab.color : 'text-slate-400'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Modal Main Body */}
          <div className="flex-1 overflow-y-auto p-6 bg-slate-950/10 flex flex-col">
            
            {/* Outline Summaries Tab */}
            {activeTab === 'summary' && (
              <div className="flex flex-col gap-4 animate-fade-in">
                <div className="flex items-center gap-2 text-cyan-400">
                  <Sparkles className="w-4 h-4 text-cyan-400 animate-spin" />
                  <h3 className="text-xs font-black uppercase tracking-widest font-mono">Cognitive Slide Outline Outline</h3>
                </div>
                <div className="bg-slate-950/40 border border-white/5 rounded-2xl p-5 leading-relaxed">
                  {analysis.summary ? (
                    <div className="text-xs sm:text-sm text-slate-300 font-sans leading-relaxed whitespace-pre-line space-y-4">
                      {analysis.summary.split('\n').map((line, idx) => {
                        const trimmed = line.trim();
                        if (trimmed.startsWith('-') || trimmed.startsWith('*')) {
                          return (
                            <div key={idx} className="flex items-start gap-2.5 pl-2 mt-2">
                              <span className="text-cyan-400 shrink-0 font-bold mt-0.5">•</span>
                              <span className="text-slate-300 leading-relaxed font-light">{trimmed.substring(1).trim()}</span>
                            </div>
                          );
                        }
                        if (trimmed.startsWith('#')) {
                          return (
                            <h4 key={idx} className="text-xs font-extrabold text-cyan-400 uppercase tracking-wider font-mono mt-4 mb-2 flex items-center gap-1.5 border-b border-white/5 pb-1">
                              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                              <span>{trimmed.replace(/^#+\s*/, '')}</span>
                            </h4>
                          );
                        }
                        return <p key={idx} className="text-slate-300 mt-1 font-light leading-relaxed">{trimmed}</p>;
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic">No structured slide outlines generated yet.</p>
                  )}
                </div>
              </div>
            )}

            {/* Extracted Text Tab */}
            {activeTab === 'text' && (
              <div className="flex flex-col gap-4 flex-1 animate-fade-in h-full">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-widest font-mono text-indigo-400">Indexed Document Raw Content</h3>
                  <span className="text-[9px] font-mono bg-slate-950/40 px-2 py-0.5 rounded text-slate-500 uppercase">
                    Characters: {file.extractedText?.length || 0} / 40,000 max
                  </span>
                </div>
                <div className="flex-1 bg-slate-950/60 border border-white/5 rounded-2xl p-4 font-mono text-[11px] leading-relaxed text-slate-400 overflow-y-auto max-h-[360px] scrollbar-thin">
                  {file.extractedText ? (
                    <pre className="whitespace-pre-wrap select-text">{file.extractedText}</pre>
                  ) : (
                    <p className="text-slate-500 italic">No extracted index text found.</p>
                  )}
                </div>
              </div>
            )}

            {/* Viva Board Prep Tab */}
            {activeTab === 'viva' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1 animate-fade-in">
                
                {/* Left list of questions */}
                <div className="md:col-span-1 flex flex-col gap-2 border-r border-white/5 pr-4 max-h-[360px] overflow-y-auto">
                  <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase font-mono mb-2">Likely Panel Questions</span>
                  {(analysis.vivaQuestions || []).map((q, idx) => {
                    const isSelected = activeVivaIdx === idx;
                    const hasUserAnswer = !!vivaAnswers[idx];
                    return (
                      <button
                        key={idx}
                        onClick={() => setActiveVivaIdx(idx)}
                        className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer group ${
                          isSelected 
                            ? 'bg-purple-500/10 border-purple-500/40 text-purple-200' 
                            : 'bg-slate-900/30 border-white/5 text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                        }`}
                      >
                        <span className="text-[9px] font-bold tracking-widest uppercase text-purple-400/80">Question {idx + 1}</span>
                        <p className="text-[11.5px] font-light leading-snug line-clamp-2 mt-0.5">{q}</p>
                        {hasUserAnswer && (
                          <div className="flex items-center gap-1 text-[9px] text-emerald-400 font-bold mt-1 uppercase">
                            <CheckCircle2 className="w-3 h-3" /> Answer Drafted
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Right Workspace answer practice */}
                <div className="md:col-span-2 flex flex-col gap-4">
                  {analysis.vivaQuestions && analysis.vivaQuestions[activeVivaIdx] ? (
                    <div className="flex flex-col gap-3 h-full">
                      <div className="bg-purple-500/5 border border-purple-500/10 rounded-2xl p-4">
                        <span className="text-[9px] font-bold tracking-widest uppercase text-purple-400">ACTIVE BOARD QUESTION {activeVivaIdx + 1}</span>
                        <h4 className="text-xs sm:text-sm font-bold text-white leading-relaxed mt-1">
                          {analysis.vivaQuestions[activeVivaIdx]}
                        </h4>
                      </div>

                      <div className="flex flex-col gap-2 flex-1">
                        <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono">Draft your verbal justification response:</label>
                        <textarea
                          value={vivaAnswers[activeVivaIdx] || ''}
                          onChange={(e) => handleVivaAnswerChange(activeVivaIdx, e.target.value)}
                          placeholder="Type your response draft here. Practice justifying your technical decisions, methodologies, or gaps..."
                          className="w-full flex-1 min-h-[140px] bg-slate-950/60 border border-white/5 rounded-2xl p-3.5 text-xs text-slate-300 focus:outline-none focus:border-purple-500/40 focus:ring-1 focus:ring-purple-500/20 font-sans resize-none leading-relaxed"
                        />
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-purple-400/90 font-mono bg-purple-500/5 px-3 py-2 rounded-xl border border-purple-500/10">
                        <div className="flex items-center gap-1.5">
                          <PenTool className="w-3.5 h-3.5 shrink-0" />
                          <span>Sentira Panel Coaching Tip: Highlight practical constraints and limitations in your answer.</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-slate-500 py-10">
                      <HelpCircle className="w-10 h-10 animate-pulse text-slate-600 mb-2" />
                      <p className="text-xs italic">Select a panel question on the left to begin practice.</p>
                    </div>
                  )}
                </div>

              </div>
            )}

            {/* Presentation Coaching Tab */}
            {activeTab === 'coaching' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
                
                {/* Delivery Tips */}
                <div className="flex flex-col gap-3">
                  <h4 className="text-xs font-black uppercase tracking-widest font-mono text-amber-400 flex items-center gap-1.5">
                    <Lightbulb className="w-4 h-4 text-amber-400" />
                    <span>Presentation Delivery Tips</span>
                  </h4>
                  <div className="flex flex-col gap-3">
                    {analysis.presentationTips?.length > 0 ? (
                      analysis.presentationTips.map((tip, idx) => (
                        <div key={idx} className="bg-slate-900/30 border border-white/5 rounded-2xl p-3.5 flex items-start gap-3 hover:bg-slate-900/50 transition-all">
                          <div className="w-6 h-6 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5">
                            {idx + 1}
                          </div>
                          <p className="text-[11.5px] font-light leading-relaxed text-slate-300">{tip}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-500 italic">No presentation tips available.</p>
                    )}
                  </div>
                </div>

                {/* Conceptual Improvements */}
                <div className="flex flex-col gap-3">
                  <h4 className="text-xs font-black uppercase tracking-widest font-mono text-indigo-400 flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-indigo-400" />
                    <span>Layout & Takeaway Improvements</span>
                  </h4>
                  <div className="flex flex-col gap-3">
                    {analysis.improvements?.length > 0 ? (
                      analysis.improvements.map((imp, idx) => (
                        <div key={idx} className="bg-slate-900/30 border border-white/5 rounded-2xl p-3.5 flex items-start gap-3 hover:bg-slate-900/50 transition-all">
                          <div className="w-6 h-6 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5">
                            ✓
                          </div>
                          <p className="text-[11.5px] font-light leading-relaxed text-slate-300">{imp}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-500 italic">No slide design improvements available.</p>
                    )}
                  </div>
                </div>

              </div>
            )}

          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default React.memo(FileAnalysisModal);
