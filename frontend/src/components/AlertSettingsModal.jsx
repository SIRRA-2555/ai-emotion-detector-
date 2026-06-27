import React, { useState, useEffect } from 'react';
import { Settings, X, Volume2, VolumeX, Eye, Bell, ShieldAlert } from 'lucide-react';
import GlassCard from './GlassCard';

const AlertSettingsModal = ({ isOpen, onClose }) => {
  const [settings, setSettings] = useState({
    enabled: true,
    sensitivity: 'medium',
    voice: 'AI Assistant',
    silentMode: false,
    soundVolume: 0.5,
    alertTone: 'soft'
  });

  useEffect(() => {
    // Load settings from localStorage
    const savedSettings = localStorage.getItem('focusProtectionSettings');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        setSettings({
          enabled: parsed.enabled ?? true,
          sensitivity: parsed.sensitivity ?? 'medium',
          voice: parsed.voice ?? 'AI Assistant',
          silentMode: parsed.silentMode ?? false,
          soundVolume: parsed.soundVolume ?? 0.5,
          alertTone: parsed.alertTone ?? 'soft'
        });
      } catch (e) {
        console.error('Failed to parse focus protection settings');
      }
    }
  }, [isOpen]);

  const saveSettings = (newSettings) => {
    setSettings(newSettings);
    localStorage.setItem('focusProtectionSettings', JSON.stringify(newSettings));
  };

  const toggleEnabled = () => saveSettings({ ...settings, enabled: !settings.enabled });
  const toggleSilentMode = () => saveSettings({ ...settings, silentMode: !settings.silentMode });
  const setSensitivity = (level) => saveSettings({ ...settings, sensitivity: level });
  const setVoice = (voice) => saveSettings({ ...settings, voice });
  const setSoundVolume = (vol) => saveSettings({ ...settings, soundVolume: parseFloat(vol) });
  const setAlertTone = (tone) => saveSettings({ ...settings, alertTone: tone });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <GlassCard className="w-full max-w-md border border-cyan-500/30 shadow-[0_0_40px_rgba(6,182,212,0.15)] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/5 bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white tracking-tight uppercase">Focus Protection</h2>
              <p className="text-[10px] text-cyan-400 font-medium tracking-wider uppercase">Alert Preferences</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 flex flex-col gap-6 max-h-[70vh] overflow-y-auto">
          
          {/* Main Toggle */}
          <div className="flex items-center justify-between bg-slate-950/40 p-4 rounded-xl border border-white/5">
            <div className="flex flex-col">
              <span className="text-sm font-bold text-white">Enable Protection</span>
              <span className="text-xs text-slate-400 mt-0.5">Actively monitor attention and eyes</span>
            </div>
            <button 
              onClick={toggleEnabled}
              className={`w-12 h-6 rounded-full transition-colors relative flex items-center px-1 ${settings.enabled ? 'bg-cyan-500' : 'bg-slate-700'}`}
            >
              <div className={`w-4 h-4 rounded-full bg-white transition-transform ${settings.enabled ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>

          {/* Sensitivity */}
          <div className={`flex flex-col gap-3 ${!settings.enabled ? 'opacity-50 pointer-events-none' : ''}`}>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <Eye className="w-4 h-4" /> Detection Sensitivity
            </span>
            <div className="grid grid-cols-3 gap-2">
              {['low', 'medium', 'high'].map(level => (
                <button
                  key={level}
                  onClick={() => setSensitivity(level)}
                  className={`py-2 rounded-lg text-xs font-bold capitalize transition-all border ${
                    settings.sensitivity === level 
                      ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300' 
                      : 'bg-slate-900 border-white/5 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-slate-500">
              {settings.sensitivity === 'high' ? 'Alerts immediately if eyes wander or close briefly.' :
               settings.sensitivity === 'medium' ? 'Balanced detection. Alerts after a few seconds of distraction.' :
               'Only alerts on prolonged distractions or sleepiness.'}
            </p>
          </div>

          {/* Voice & Sound */}
          <div className={`flex flex-col gap-3 ${!settings.enabled ? 'opacity-50 pointer-events-none' : ''}`}>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <Bell className="w-4 h-4" /> Audio Alerts
            </span>
            
            <div className="flex items-center justify-between bg-slate-950/40 p-4 rounded-xl border border-white/5">
              <div className="flex items-center gap-3">
                {settings.silentMode ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-white">Silent Mode</span>
                  <span className="text-xs text-slate-400 mt-0.5">Visual glowing alerts only</span>
                </div>
              </div>
              <button 
                onClick={toggleSilentMode}
                className={`w-12 h-6 rounded-full transition-colors relative flex items-center px-1 ${settings.silentMode ? 'bg-amber-500' : 'bg-slate-700'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white transition-transform ${settings.silentMode ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>

            {!settings.silentMode && (
              <div className="flex flex-col gap-4 bg-slate-950/20 p-4 rounded-xl border border-white/5">
                {/* Volume Slider Control */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-center text-xs font-semibold text-slate-300">
                    <span>Alert Volume</span>
                    <span className="text-cyan-400 font-mono">{Math.round(settings.soundVolume * 100)}%</span>
                  </div>
                  <input 
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={settings.soundVolume}
                    onChange={(e) => setSoundVolume(e.target.value)}
                    className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                  />
                </div>

                {/* Tone selector */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">Alert Sound Tone</span>
                  <div className="grid grid-cols-2 gap-2">
                    {['soft', 'futuristic'].map(tone => (
                      <button
                        key={tone}
                        type="button"
                        onClick={() => setAlertTone(tone)}
                        className={`py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all border ${
                          settings.alertTone === tone 
                            ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300' 
                            : 'bg-slate-900 border-white/5 text-slate-400 hover:bg-slate-800'
                        }`}
                      >
                        {tone} tone
                      </button>
                    ))}
                  </div>
                </div>

                {/* AI Warning Voice */}
                <div className="flex flex-col gap-1.5 pt-2 border-t border-white/5">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">AI Warning Voice</span>
                  <div className="grid grid-cols-2 gap-2">
                    {['AI Assistant', 'System Alert'].map(v => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setVoice(v)}
                        className={`py-1.5 rounded-lg text-[10px] font-bold transition-all border ${
                          settings.voice === v 
                            ? 'bg-purple-500/20 border-purple-500/50 text-purple-300' 
                            : 'bg-slate-900 border-white/5 text-slate-400 hover:bg-slate-800'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </GlassCard>
    </div>
  );
};

export default AlertSettingsModal;
