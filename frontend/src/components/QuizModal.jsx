import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { dashboardAPI } from '../services/api';
import { X, Award, ShieldCheck, ShieldAlert, Sparkles, BookOpen } from 'lucide-react';
import GlassCard from './GlassCard';

const QuizModal = ({ isOpen, onClose, onQuizComplete }) => {
  const [loading, setLoading] = useState(false);
  const [quizData, setQuizData] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [xpEarned, setXpEarned] = useState(0);

  // Fetch quiz when opened
  useEffect(() => {
    if (isOpen) {
      const fetchQuiz = async () => {
        setLoading(true);
        setQuizData(null);
        setCurrentIdx(0);
        setSelectedAnswer(null);
        setIsAnswered(false);
        setScore(0);
        setQuizSubmitted(false);
        try {
          const data = await dashboardAPI.getQuiz();
          setQuizData(data);
        } catch (err) {
          console.error("Failed generating quiz:", err);
          alert("Failed to generate AI Quiz. Please check your network or try again!");
          onClose();
        } finally {
          setLoading(false);
        }
      };
      fetchQuiz();
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleOptionSelect = (optionIdx) => {
    if (isAnswered) return;
    setSelectedAnswer(optionIdx);
    setIsAnswered(true);

    const isCorrect = optionIdx === quizData.questions[currentIdx].answerIndex;
    if (isCorrect) {
      setScore(prev => prev + 1);
    }
  };

  const handleNext = async () => {
    if (currentIdx < quizData.questions.length - 1) {
      setCurrentIdx(prev => prev + 1);
      setSelectedAnswer(null);
      setIsAnswered(false);
    } else {
      // Submit results
      setLoading(true);
      try {
        const response = await dashboardAPI.submitQuiz({
          topic: quizData.topic,
          score: score,
          totalQuestions: quizData.questions.length
        });
        setXpEarned(response.xpEarned);
        setQuizSubmitted(true);
        if (onQuizComplete) {
          onQuizComplete(response);
        }
      } catch (err) {
        console.error("Failed submitting quiz:", err);
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm">
      <div className="w-full max-w-xl relative">
        <GlassCard className="border border-white/10 shadow-2xl relative">
          
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-xl border border-white/5 text-slate-400 hover:text-white transition-all hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>

          {loading && !quizData && (
            <div className="py-12 flex flex-col items-center justify-center gap-4 text-center">
              <div className="relative w-12 h-12">
                <div className="absolute inset-0 border-4 border-indigo-500/20 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-t-indigo-500 rounded-full animate-spin"></div>
              </div>
              <div>
                <h3 className="font-extrabold text-white text-base">Generating AI Quiz...</h3>
                <p className="text-xs text-indigo-400 mt-1 uppercase tracking-widest animate-pulse">Assembling custom question matrix</p>
              </div>
            </div>
          )}

          {!loading && quizData && !quizSubmitted && (
            <div>
              {/* Header Topic */}
              <div className="flex items-center gap-2 text-indigo-400 font-extrabold text-xs tracking-wider uppercase mb-2 border-b border-white/5 pb-2">
                <BookOpen className="w-4 h-4" />
                <span>AI QUIZ PANEL • {quizData.topic}</span>
              </div>

              {/* Progress dots */}
              <div className="flex items-center gap-1.5 mb-6">
                {quizData.questions.map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                      idx === currentIdx
                        ? 'bg-indigo-500 shadow-sm shadow-indigo-500/50'
                        : idx < currentIdx
                        ? 'bg-indigo-500/40'
                        : 'bg-white/5'
                    }`}
                  ></div>
                ))}
              </div>

              {/* Question slide */}
              <div className="mb-6 min-h-[80px]">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                  Question {currentIdx + 1} of {quizData.questions.length}
                </span>
                <h3 className="text-lg font-bold text-white leading-snug mt-1">
                  {quizData.questions[currentIdx].question}
                </h3>
              </div>

              {/* Options */}
              <div className="flex flex-col gap-3">
                {quizData.questions[currentIdx].options.map((opt, oIdx) => {
                  const isCorrectAnswer = oIdx === quizData.questions[currentIdx].answerIndex;
                  const isSelected = oIdx === selectedAnswer;
                  
                  let optStyle = 'border-white/5 bg-slate-950/20 text-slate-300 hover:bg-white/5 hover:border-white/10';
                  let statusIcon = null;

                  if (isAnswered) {
                    if (isCorrectAnswer) {
                      optStyle = 'border-green-500/30 bg-green-500/10 text-green-300';
                      statusIcon = <ShieldCheck className="w-4.5 h-4.5 text-green-400" />;
                    } else if (isSelected) {
                      optStyle = 'border-red-500/30 bg-red-500/10 text-red-300';
                      statusIcon = <ShieldAlert className="w-4.5 h-4.5 text-red-400" />;
                    } else {
                      optStyle = 'border-white/5 bg-slate-950/10 text-slate-500 opacity-60';
                    }
                  }

                  return (
                    <button
                      key={oIdx}
                      disabled={isAnswered}
                      onClick={() => handleOptionSelect(oIdx)}
                      className={`w-full px-4 py-3 rounded-xl border text-left text-sm font-medium flex items-center justify-between transition-all duration-200 active:scale-99 ${optStyle}`}
                    >
                      <span>{opt}</span>
                      {statusIcon}
                    </button>
                  );
                })}
              </div>

              {/* Animated Explanation */}
              <AnimatePresence>
                {isAnswered && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-5 p-3 rounded-xl bg-slate-950/45 border border-white/5 text-xs leading-relaxed text-slate-400 font-light"
                  >
                    <p className="font-semibold text-slate-300 mb-1">Explanation:</p>
                    <p>{quizData.questions[currentIdx].explanation}</p>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Bottom Action button */}
              {isAnswered && (
                <div className="flex justify-end mt-6">
                  <button
                    onClick={handleNext}
                    className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs tracking-wider uppercase transition-all shadow-md shadow-indigo-600/20 active:scale-95 flex items-center gap-1.5"
                  >
                    <span>{currentIdx < quizData.questions.length - 1 ? 'Next Question' : 'Submit Quiz'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Quiz Results Screen */}
          {quizSubmitted && (
            <div className="py-6 flex flex-col items-center text-center gap-5">
              <div className="w-16 h-16 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shadow-lg shadow-indigo-500/10">
                <Award className="w-8 h-8 text-indigo-400 animate-bounce" />
              </div>

              <div>
                <h3 className="font-extrabold text-2xl text-white">Quiz Evaluation Completed</h3>
                <p className="text-xs text-indigo-400 font-bold uppercase tracking-widest mt-1">Topic: {quizData?.topic}</p>
              </div>

              {/* Score card details */}
              <div className="flex items-center gap-8 bg-slate-950/40 border border-white/5 rounded-2xl p-4 w-full justify-around mt-2">
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Accuracy</span>
                  <span className="text-xl font-black text-white">{score} / {quizData?.questions.length}</span>
                </div>
                <div className="h-8 border-l border-white/10"></div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">XP gained</span>
                  <span className="text-xl font-black text-emerald-400 flex items-center gap-1">
                    <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>+{xpEarned} XP</span>
                  </span>
                </div>
              </div>

              <div className="text-xs text-slate-400 font-light leading-relaxed max-w-sm">
                {score >= 4 
                  ? "Outstanding! You have successfully mastered this topic, and it is now promoted to your Strong Topics list."
                  : "Good effort! Let's keep talking with Sentira AI and reviewing our weak study points to ace the next checkup quiz."
                }
              </div>

              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs tracking-wider uppercase transition-all shadow-md shadow-indigo-600/20 active:scale-95 mt-4"
              >
                Close Portal
              </button>
            </div>
          )}

        </GlassCard>
      </div>
    </div>
  );
};

export default QuizModal;
