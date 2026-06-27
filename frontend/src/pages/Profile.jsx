import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { User, Eye, EyeOff, ShieldCheck, Cpu, Key, Award, Check } from 'lucide-react';
import GlassCard from '../components/GlassCard';

const Profile = () => {
  const { user, updateProfile } = useAuth();
  
  const [formData, setFormData] = useState({
    name: '',
    subject: ''
  });
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  
  // Custom API key override state
  const [apiKeyOverride, setApiKeyOverride] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [apiKeySaved, setApiKeySaved] = useState(false);

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.profile.name || user.username,
        subject: user.profile.subject || 'General Science & Tech'
      });
    }

    const savedKey = localStorage.getItem('openai_key_override') || '';
    setApiKeyOverride(savedKey);
    if (savedKey) {
      setApiKeySaved(true);
    }
  }, [user]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatusMsg('');

    try {
      await updateProfile(formData);
      setStatusMsg('Profile parameters updated successfully!');
      setTimeout(() => setStatusMsg(''), 3000);
    } catch (err) {
      console.error(err);
      setStatusMsg('Failed to update profile settings.');
    } finally {
      setLoading(false);
    }
  };

  const handleApiKeySave = (e) => {
    e.preventDefault();
    if (apiKeyOverride.trim()) {
      localStorage.setItem('openai_key_override', apiKeyOverride.trim());
      setApiKeySaved(true);
      alert("Local OpenAI API key configured successfully! Sentira AI's speech capabilities are now active.");
    } else {
      localStorage.removeItem('openai_key_override');
      setApiKeySaved(false);
      alert("Local API key override removed. Sentira AI will fallback to local node simulations.");
    }
  };

  const handleApiKeyDelete = () => {
    localStorage.removeItem('openai_key_override');
    setApiKeyOverride('');
    setApiKeySaved(false);
    alert("Local API key override cleared.");
  };

  const subjects = [
    'General Science & Tech',
    'Computer Science & Coding',
    'Mathematics & Physics',
    'English Language & Literature',
    'History & World Cultures'
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 flex flex-col gap-6">
      
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight text-white flex items-center gap-2">
          <Cpu className="w-8 h-8 text-indigo-400" />
          <span>PORTAL CONFIGURATION</span>
        </h2>
        <p className="text-xs text-slate-400 mt-1 font-light uppercase tracking-wider">
          Configure learning metrics, academic goals, and secure AI credentials
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Left column: Student statistics card summary */}
        <div className="md:col-span-1 flex flex-col gap-6">
          <GlassCard className="flex flex-col items-center text-center p-6 border border-white/10 relative">
            <div className="w-16 h-16 rounded-full bg-slate-950/80 border border-white/10 flex items-center justify-center relative mb-4">
              <User className="w-8 h-8 text-indigo-400" />
            </div>

            <h3 className="text-lg font-bold text-white tracking-wide">{user?.username}</h3>
            <p className="text-xs text-slate-500 font-light mt-0.5">{user?.email}</p>

            <hr className="w-full border-white/5 my-4" />

            <div className="flex flex-col gap-3 w-full text-xs font-semibold text-slate-400">
              <div className="flex justify-between items-center bg-slate-950/20 px-3 py-2 rounded-xl border border-white/5">
                <span>Subject Index</span>
                <span className="text-indigo-400">{user?.profile?.subject.split(' ')[0]}</span>
              </div>
              <div className="flex justify-between items-center bg-slate-950/20 px-3 py-2 rounded-xl border border-white/5">
                <span>Account Tier</span>
                <span className="text-indigo-300 flex items-center gap-0.5">
                  <Award className="w-3.5 h-3.5" /> Premium
                </span>
              </div>
            </div>
          </GlassCard>
        </div>

        {/* Right column: Config settings fields */}
        <div className="md:col-span-2 flex flex-col gap-6">
          
          {/* Profile Form */}
          <GlassCard className="border border-white/10 flex flex-col gap-4">
            <h3 className="font-extrabold text-sm text-slate-200 tracking-wider uppercase border-b border-white/5 pb-2.5">
              PERSONAL ACADEMIC PARAMETERS
            </h3>

            {statusMsg && (
              <div className="px-4 py-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold flex items-center gap-1.5 animate-pulse">
                <Check className="w-4 h-4 shrink-0 text-indigo-400" />
                <span>{statusMsg}</span>
              </div>
            )}

            <form onSubmit={handleProfileSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Student Full Name</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl glass-input text-sm"
                  placeholder="Enter your full name"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Tutoring Focus Area</label>
                <select
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-xl glass-input text-sm appearance-none cursor-pointer"
                  style={{
                    backgroundImage: `url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none'%3E%3Cpath d='M7 9l3 3 3-3' stroke='%2394a3b8' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`,
                    backgroundPosition: 'right 1rem center',
                    backgroundSize: '1.25em 1.25em',
                    backgroundRepeat: 'no-repeat'
                  }}
                >
                  {subjects.map((subj, idx) => (
                    <option key={idx} value={subj} className="bg-slate-900 text-white">
                      {subj}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs tracking-wider uppercase transition-all shadow-md shadow-indigo-600/20 active:scale-95 self-end"
              >
                {loading ? 'Saving Changes...' : 'Save Parameters'}
              </button>
            </form>
          </GlassCard>

          {/* Secure Client API Key Overrides Form */}
          <GlassCard className="border border-white/10 flex flex-col gap-4">
            <div>
              <h3 className="font-extrabold text-sm text-slate-200 tracking-wider uppercase flex items-center gap-1.5">
                <Key className="w-4 h-4 text-indigo-400" />
                <span>SECURE CLIENT API CREDENTIALS</span>
              </h3>
              <p className="text-[10px] text-slate-400 leading-relaxed font-light mt-1">
                To experience **full-fidelity neural speech audio and Whisper transcriptions**, you can provide your personal OpenAI API Key. It is saved 100% locally in your browser's private localStorage and is never uploaded directly to external networks.
              </p>
            </div>

            <form onSubmit={handleApiKeySave} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">OpenAI API Key Override</label>
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={apiKeyOverride}
                    onChange={(e) => setApiKeyOverride(e.target.value)}
                    placeholder={apiKeySaved ? '••••••••••••••••••••••••••••••••••••' : 'sk-...'}
                    className="w-full pl-4 pr-10 py-2.5 rounded-xl glass-input text-sm tracking-wide font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-3 top-3.5 text-slate-400 hover:text-white"
                  >
                    {showKey ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-between items-center gap-3 mt-1">
                <div className="flex items-center gap-1.5">
                  {apiKeySaved ? (
                    <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full uppercase tracking-wider">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Neural Link Active</span>
                    </div>
                  ) : (
                    <div className="text-[10px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full uppercase tracking-wider animate-pulse">
                      <span>Simulation Mode</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {apiKeySaved && (
                    <button
                      type="button"
                      onClick={handleApiKeyDelete}
                      className="px-4 py-2.5 rounded-xl border border-red-500/20 hover:bg-red-950/15 hover:border-red-500/40 text-red-400 font-semibold text-xs tracking-wider uppercase transition-all"
                    >
                      Clear Key
                    </button>
                  )}
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs tracking-wider uppercase transition-all shadow-md shadow-indigo-600/20 active:scale-95"
                  >
                    Configure Credentials
                  </button>
                </div>
              </div>
            </form>
          </GlassCard>

        </div>

      </div>

    </div>
  );
};

export default Profile;
