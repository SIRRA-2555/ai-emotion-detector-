import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Camera, CameraOff, AlertTriangle, Target, Activity, Settings, ShieldAlert } from 'lucide-react';
import { tutorAPI } from '../services/api';
import AlertSettingsModal from './AlertSettingsModal';

const WebcamHUD = ({
  onTelemetryUpdate,
  telemetryRef,
  emotionConfig,
  studyMode,
}) => {
  // Real-time Facial Tracking states (isolated locally)
  const [webcamEmotion, setWebcamEmotion] = useState('Neutral');
  const [focusLevel, setFocusLevel] = useState(90);
  const [engagementScore, setEngagementScore] = useState(78);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraDenied, setCameraDenied] = useState(false);
  const [activeBias, setActiveBias] = useState(null);
  const [distracted, setDistracted] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [alertLevel, setAlertLevel] = useState('none'); // 'none', 'warning', 'critical'
  const [alertMessage, setAlertMessage] = useState('');

  // Posture and Confidence Analysis states (for Interview Prep Mode)
  const [postureText, setPostureText] = useState('EXCELLENT');
  const [confidenceAnalysisText, setConfidenceAnalysisText] = useState('HIGH');

  // Raw metrics
  const [confidenceScore, setConfidenceScore] = useState(82);
  const [liveSmileMetric, setLiveSmileMetric] = useState(0);
  const [liveBrowDist, setLiveBrowDist] = useState(0.18);
  const [liveEyeOpenness, setLiveEyeOpenness] = useState(0.015);
  const [liveMouthOpen, setLiveMouthOpen] = useState(0.005);
  const [liveEAR, setLiveEAR] = useState(0.28);
  const [eyeStateText, setEyeStateText] = useState('OPEN');

  // History list for local tracking (if drawer is open)
  const [emotionHistory, setEmotionHistory] = useState([]);
  const rawEmotionBufferRef = useRef([]);

  // Synchronous telemetry refs
  const focusRef = useRef(90);
  const engagementRef = useRef(78);
  const emotionBiasRef = useRef(null);
  const lastScanTimeRef = useRef(0);
  const confirmedEmotionRef = useRef('Neutral');

  // Sliding history buffers for raw biometric landmark ratios
  const smileHistoryRef = useRef([]);
  const browHistoryRef = useRef([]);
  const eyeHistoryRef = useRef([]);
  const mouthHistoryRef = useRef([]);
  const earHistoryRef = useRef([]);
  const smileCurveHistoryRef = useRef([]);
  const cheekLiftHistoryRef = useRef([]);
  const cheekCompHistoryRef = useRef([]);
  const pitchHistoryRef = useRef([]);
  const yawHistoryRef = useRef([]);
  const rollHistoryRef = useRef([]);

  // HTML Media and MediaPipe refs
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const faceMeshAnimationFrame = useRef(null);
  const faceMeshSendAnimationFrame = useRef(null);
  const streamRef = useRef(null);
  const activeCameraInstanceRef = useRef(null);
  const activeFaceMeshRef = useRef(null);
  const latestLandmarksRef = useRef(null);
  const distractionCounterRef = useRef(0);
  const yawnStartTimeRef = useRef(0);
  const yawnsCountRef = useRef(0);
  const faceMissingCounterRef = useRef(0);
  const eyesClosedCounterRef = useRef(0);
  const lookAwayCounterRef = useRef(0);
  const lastSpokenTimeRef = useRef(0);
  const faceEverDetectedRef = useRef(false);
  const focusStateRef = useRef('focused'); // 'focused', 'warning', 'distracted', 'recovering'
  const recoveryCounterRef = useRef(0);

  // Consecutive counts refs for smart transitions & natural decay
  const consecutiveNewEmotionCountRef = useRef(0);
  const lastNewEmotionRef = useRef('Neutral');
  const consecutiveNeutralCountRef = useRef(0);

  const lastBeepTimeRef = useRef(0);
  const audioCtxRef = useRef(null);
  const isMountedRef = useRef(true);
  const scanTimeoutRef = useRef(null);

  // Load Focus Protection Settings
  const getProtectionSettings = () => {
    try {
      const saved = localStorage.getItem('focusProtectionSettings');
      if (saved) return JSON.parse(saved);
    } catch(e) {}
    return { enabled: true, sensitivity: 'medium', voice: 'AI Assistant', silentMode: false, soundVolume: 0.5, alertTone: 'soft' };
  };

  const playWarningBeep = useCallback(() => {
    const settings = getProtectionSettings();
    if (settings.silentMode || !settings.enabled) return;
    
    // Throttle alert sounds to play once every 1.5 seconds for beautiful pulsing alerts
    const now = Date.now();
    if (now - lastBeepTimeRef.current < 1500) return;
    lastBeepTimeRef.current = now;
    
    try {
      if (!audioCtxRef.current) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) {
          audioCtxRef.current = new AudioContext();
        }
      }
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      
      const volume = settings.soundVolume ?? 0.5;
      const toneType = settings.alertTone ?? 'soft';
      const currentTime = ctx.currentTime;
      
      gainNode.gain.setValueAtTime(0, currentTime);
      
      if (toneType === 'futuristic') {
        // Futuristic double electronic high-frequency chirps
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, currentTime); // A5
        osc.frequency.exponentialRampToValueAtTime(1760, currentTime + 0.1); // A6
        gainNode.gain.linearRampToValueAtTime(volume, currentTime + 0.05);
        gainNode.gain.linearRampToValueAtTime(0, currentTime + 0.15);
        
        const osc2 = ctx.createOscillator();
        const gainNode2 = ctx.createGain();
        osc2.connect(gainNode2);
        gainNode2.connect(ctx.destination);
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(1046.5, currentTime + 0.1); // C6
        osc2.frequency.exponentialRampToValueAtTime(2093, currentTime + 0.15); // C7
        gainNode2.gain.setValueAtTime(0, currentTime + 0.1);
        gainNode2.gain.linearRampToValueAtTime(volume * 0.8, currentTime + 0.15);
        gainNode2.gain.linearRampToValueAtTime(0, currentTime + 0.3);
        
        osc.start(currentTime);
        osc.stop(currentTime + 0.2);
        osc2.start(currentTime + 0.1);
        osc2.stop(currentTime + 0.35);
      } else {
        // Soft warm pulsing triangle synth wave
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(330, currentTime); // E4
        osc.frequency.linearRampToValueAtTime(220, currentTime + 0.4); // A3
        
        gainNode.gain.linearRampToValueAtTime(volume, currentTime + 0.1);
        gainNode.gain.linearRampToValueAtTime(volume * 0.5, currentTime + 0.25);
        gainNode.gain.linearRampToValueAtTime(0, currentTime + 0.4);
        
        osc.start(currentTime);
        osc.stop(currentTime + 0.45);
      }
    } catch (e) {
      console.warn("Dynamic sound synth error:", e);
    }
  }, []);

  const triggerVoiceAlert = useCallback((message) => {
    const settings = getProtectionSettings();
    if (settings.silentMode || !settings.enabled) return;
    
    // Throttle voice alerts to once every 10 seconds
    if (Date.now() - lastSpokenTimeRef.current < 10000) return;
    
    lastSpokenTimeRef.current = Date.now();
    
    const utterance = new SpeechSynthesisUtterance(message);
    // Simple heuristic to try and pick a different voice if requested
    const voices = window.speechSynthesis.getVoices();
    if (settings.voice === 'System Alert' && voices.length > 1) {
      utterance.voice = voices[1]; // try to pick alternative
    }
    utterance.rate = 1.1;
    utterance.pitch = 0.9;
    window.speechSynthesis.speak(utterance);
  }, []);

  // Update telemetry timeline log
  const updateTelemetryTimeline = useCallback((emotion, timeString) => {
    setEmotionHistory(prev => {
      const newHistory = [...prev, { time: timeString, emotion }];
      if (newHistory.length > 10) newHistory.shift();
      return newHistory;
    });
  }, []);

  const drawSweepingLaserFallback = (ctx, canvas) => {
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const scanLineY = Math.abs(Math.sin(Date.now() * 0.0015)) * canvas.height;
    ctx.moveTo(0, scanLineY);
    ctx.lineTo(canvas.width, scanLineY);
    ctx.stroke();

    ctx.fillStyle = 'rgba(6, 182, 212, 0.8)';
    ctx.font = 'bold 8px monospace';
    ctx.fillText('MESH DISCONNECTED: SCANNING...', 10, 20);
  };

  // Local heuristics
  const runBrowserHeuristics = (smileMetric, browDist, averageEyeOpen, mouthOpenVertical, avgEAR = 0.28, headPitch = 0.0, headYaw = 0.0, headRoll = 0.0) => {
    let rawEmotion = 'Neutral';
    let confidence = 0.76;

    const localIsSmiling = smileMetric > 0.025;
    const yawVal = Math.abs(headYaw);
    const pitchVal = Math.abs(headPitch);
    const rollDeg = Math.abs(headRoll * (180 / Math.PI));

    // 1. Tired (Yawning or drooping eyes)
    if ((mouthOpenVertical > 0.040 && !localIsSmiling) || avgEAR < 0.22 || averageEyeOpen < 0.011) {
      rawEmotion = 'Tired';
      confidence = avgEAR < 0.22 ? Math.min(0.98, 0.75 + (0.22 - avgEAR) * 3) : 0.85;
    }
    // 2. Surprised (Wide eyes and open mouth)
    else if (averageEyeOpen > 0.021 && mouthOpenVertical > 0.030 && !localIsSmiling) {
      rawEmotion = 'Surprised';
      confidence = Math.min(0.98, 0.70 + (averageEyeOpen - 0.021) * 15 + mouthOpenVertical * 2);
    }
    // 3. Happy (Clear smile)
    else if (smileMetric > 0.015) {
      rawEmotion = 'Happy';
      confidence = Math.min(0.99, 0.75 + smileMetric * 8);
    }
    // 4. Angry (Narrow brows and slight mouth contraction/frown)
    else if (browDist < 0.135 && smileMetric < -0.005) {
      rawEmotion = 'Angry';
      confidence = Math.min(0.95, 0.70 + (0.135 - browDist) * 10);
    }
    // 5. Frustrated (Narrow brows and frowning mouth)
    else if (browDist < 0.145 && smileMetric < -0.002) {
      rawEmotion = 'Frustrated';
      confidence = Math.min(0.95, 0.65 + (0.145 - browDist) * 10);
    }
    // 6. Confused (Contracted brows, slight mouth frown or head tilted)
    else if ((browDist < 0.168 && smileMetric >= -0.005 && smileMetric <= 0.010) || yawVal > 0.08 || pitchVal > 0.08 || rollDeg > 8.0) {
      rawEmotion = 'Confused';
      confidence = 0.82;
    }
    // 7. Sad (Drooping mouth corner)
    else if (smileMetric < -0.002) {
      rawEmotion = 'Sad';
      confidence = Math.min(0.96, 0.68 + Math.abs(smileMetric) * 20);
    }
    // 8. Focused (Good posture, stable upright head, direct gaze, low mouth movement)
    else if (avgEAR >= 0.25 && avgEAR <= 0.32 && yawVal < 0.08 && pitchVal < 0.08 && rollDeg < 6.0 && mouthOpenVertical < 0.015 && smileMetric >= -0.002 && smileMetric < 0.015) {
      rawEmotion = 'Focused';
      confidence = 0.90;
    }
    // 9. Neutral (Default baseline)
    else {
      rawEmotion = 'Neutral';
      confidence = 0.82;
    }

    return { emotion: rawEmotion, confidence };
  };

  const updateEmotionState = useCallback((rawEmotion, confidence) => {
    // 0. Manual Override Fast-Path: Completely bypass voting buffer & decay checks when overridden
    if (emotionBiasRef.current !== null) {
      confirmedEmotionRef.current = rawEmotion;
      const finalConfPercent = Math.round(confidence * 100);
      setWebcamEmotion(rawEmotion);
      setConfidenceScore(finalConfPercent);
      
      // Mutate shared references directly
      let targetFocus = 85;
      if (rawEmotion === 'Focused') targetFocus = 97;
      else if (rawEmotion === 'Tired') targetFocus = 28;
      else if (rawEmotion === 'Confused') targetFocus = 72;
      else if (rawEmotion === 'Happy') targetFocus = 96;
      else if (rawEmotion === 'Frustrated') targetFocus = 55;
      else if (rawEmotion === 'Sad') targetFocus = 48;
      else if (rawEmotion === 'Angry') targetFocus = 52;
      else if (rawEmotion === 'Surprised') targetFocus = 88;
      else if (rawEmotion === 'Neutral') targetFocus = 92;

      let targetEng = 78;
      if (rawEmotion === 'Focused') targetEng = 88;
      else if (rawEmotion === 'Tired') targetEng = 42;
      else if (rawEmotion === 'Confused') targetEng = 76;
      else if (rawEmotion === 'Happy') targetEng = 96;
      else if (rawEmotion === 'Frustrated') targetEng = 94;
      else if (rawEmotion === 'Sad') targetEng = 34;
      else if (rawEmotion === 'Angry') targetEng = 68;
      else if (rawEmotion === 'Surprised') targetEng = 94;
      else if (rawEmotion === 'Neutral') targetEng = 78;

      focusRef.current = targetFocus;
      engagementRef.current = targetEng;
      setFocusLevel(targetFocus);
      setEngagementScore(targetEng);

      if (telemetryRef) {
        telemetryRef.current = {
          emotion: rawEmotion,
          focus: targetFocus,
          engagement: targetEng,
          confidence: finalConfPercent,
          isOverridden: true,
          emotionHistory: emotionHistory
        };
      }

      if (onTelemetryUpdate) {
        onTelemetryUpdate({
          emotion: rawEmotion,
          confidence: finalConfPercent,
          focus: targetFocus,
          engagement: targetEng,
          isManualOverride: true,
          emotionHistory: [...emotionHistory, { time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }), emotion: `${rawEmotion} (${finalConfPercent}%)` }].slice(-10)
        });
      }
      return;
    }

    // 1. Manage consecutive neutral count & natural decay
    if (rawEmotion === 'Neutral' || confidence < 0.60) {
      consecutiveNeutralCountRef.current += 1;
    } else {
      consecutiveNeutralCountRef.current = 0;
    }

    const buffer = rawEmotionBufferRef.current;
    buffer.push({ emotion: rawEmotion, confidence });
    if (buffer.length > 15) buffer.shift();

    const counts = {};
    let dominantEmotion = 'Neutral';
    let maxVotes = 0;
    let dominantConfidence = 0.76;

    buffer.forEach(item => {
      counts[item.emotion] = (counts[item.emotion] || 0) + 1;
      if (counts[item.emotion] > maxVotes) {
        maxVotes = counts[item.emotion];
        dominantEmotion = item.emotion;
        dominantConfidence = item.confidence;
      }
    });

    const currentConfirmed = confirmedEmotionRef.current;
    let finalEmotion = currentConfirmed;

    // 2. 5+ Consecutive Frame Fast-Path
    if (rawEmotion !== currentConfirmed && rawEmotion !== 'Neutral') {
      if (rawEmotion === lastNewEmotionRef.current) {
        consecutiveNewEmotionCountRef.current += 1;
      } else {
        consecutiveNewEmotionCountRef.current = 1;
        lastNewEmotionRef.current = rawEmotion;
      }
    } else {
      consecutiveNewEmotionCountRef.current = 0;
    }

    // Determine target state (Highly responsive 3-frame fast-path & 4-vote dominant election)
    if (consecutiveNewEmotionCountRef.current >= 3) {
      finalEmotion = rawEmotion;
      consecutiveNewEmotionCountRef.current = 0;
    } else if (maxVotes >= 4) {
      finalEmotion = dominantEmotion;
    }

    // 3. Time-Based Decay to Neutral (6+ consecutive neutral/weak cycles)
    if (consecutiveNeutralCountRef.current >= 6) {
      finalEmotion = 'Neutral';
    }

    confirmedEmotionRef.current = finalEmotion;
    const finalConfPercent = Math.round(
      finalEmotion === 'Neutral' 
        ? 82 
        : finalEmotion === rawEmotion 
        ? confidence * 100 
        : dominantConfidence * 100
    );

    setWebcamEmotion(finalEmotion);
    setConfidenceScore(finalConfPercent);

    // Smoothly adapt focus level
    let targetFocus = 85;
    if (finalEmotion === 'Focused') targetFocus = 96;
    else if (finalEmotion === 'Tired') targetFocus = 28;
    else if (finalEmotion === 'Confused') targetFocus = 65;
    else if (finalEmotion === 'Happy') targetFocus = 90;
    else if (finalEmotion === 'Frustrated') targetFocus = 52;
    else if (finalEmotion === 'Sad') targetFocus = 48;
    else if (finalEmotion === 'Angry') targetFocus = 52;
    else if (finalEmotion === 'Surprised') targetFocus = 88;
    
    const nextFocus = Math.max(10, Math.min(100, Math.round(focusRef.current * 0.75 + targetFocus * 0.25)));
    focusRef.current = nextFocus;
    setFocusLevel(nextFocus);

    // Smoothly adapt engagement score
    let targetEng = 78;
    if (finalEmotion === 'Focused') targetEng = 90;
    else if (finalEmotion === 'Tired') targetEng = 34;
    else if (finalEmotion === 'Confused') targetEng = 74;
    else if (finalEmotion === 'Happy') targetEng = 98;
    else if (finalEmotion === 'Frustrated') targetEng = 88;
    else if (finalEmotion === 'Sad') targetEng = 40;
    else if (finalEmotion === 'Angry') targetEng = 68;
    else if (finalEmotion === 'Surprised') targetEng = 94;

    const nextEngagement = Math.max(10, Math.min(100, Math.round(engagementRef.current * 0.75 + targetEng * 0.25)));
    engagementRef.current = nextEngagement;
    setEngagementScore(nextEngagement);

    // Synchronously mutate parent ref
    if (telemetryRef) {
      telemetryRef.current = {
        emotion: finalEmotion,
        focus: nextFocus,
        engagement: nextEngagement,
        confidence: finalConfPercent,
        emotionHistory: emotionHistory
      };
    }

    // Notify parent about telemetry change (debounced/throttled state update)
    if (onTelemetryUpdate) {
      onTelemetryUpdate({
        emotion: finalEmotion,
        confidence: finalConfPercent,
        focus: nextFocus,
        engagement: nextEngagement,
        emotionHistory: [...emotionHistory, { time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }), emotion: `${finalEmotion} (${finalConfPercent}%)` }].slice(-10)
      });
    }

    const timestampStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    updateTelemetryTimeline(`${finalEmotion} (${finalConfPercent}%)`, timestampStr);
  }, [telemetryRef, onTelemetryUpdate, emotionHistory, updateTelemetryTimeline]);

  // MediaPipe Scanning Loop
  const drawHolographicHUD = (ctx, canvas, landmarks) => {
    const forehead = landmarks[10];
    const chin = landmarks[152];
    const leftCheek = landmarks[234];
    const rightCheek = landmarks[454];
    if (!forehead || !chin || !leftCheek || !rightCheek) return;

    // Face centroid calculations
    const faceCenterX = ((leftCheek.x + rightCheek.x) / 2) * canvas.width;
    const faceCenterY = ((forehead.y + chin.y) / 2) * canvas.height;
    const faceRadius = Math.max(
      (rightCheek.x - leftCheek.x) * canvas.width,
      (chin.y - forehead.y) * canvas.height
    ) / 1.6;

    // Determine color theme based on confirmed active emotion
    const activeEmotion = confirmedEmotionRef.current || 'Neutral';
    let themeColor = '#06b6d4'; // Cyan default
    if (['Nervous', 'Anxious', 'Sad'].includes(activeEmotion)) themeColor = '#818cf8'; // Indigo/Purple
    else if (['Frustrated', 'Angry'].includes(activeEmotion)) themeColor = '#f87171'; // Rose/Red
    else if (activeEmotion === 'Tired') themeColor = '#fbbf24'; // Amber/Yellow
    else if (['Confused', 'Surprised', 'Surprise'].includes(activeEmotion)) themeColor = '#ec4899'; // Pink/Magenta
    else if (activeEmotion === 'Happy') themeColor = '#34d399'; // Emerald/Green

    // 1. Dynamic, Breathing Glowing Border around outer canvas edges
    const pulseIntensity = 2 + Math.abs(Math.sin(Date.now() * 0.003)) * 6;
    ctx.shadowColor = themeColor;
    ctx.shadowBlur = pulseIntensity;
    ctx.strokeStyle = themeColor;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);
    ctx.shadowBlur = 0; // Reset shadow blur immediately to prevent performance lags!

    // 2. High-Tech Circular Confidence Tracking Ring around Face centroid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(faceCenterX, faceCenterY, faceRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Circular Neon Brackets
    ctx.strokeStyle = themeColor;
    ctx.lineWidth = 2.5;
    const angleOffset = Math.sin(Date.now() * 0.001) * 0.1; // subtle rotational wiggle
    // Top-Left Arc
    ctx.beginPath();
    ctx.arc(faceCenterX, faceCenterY, faceRadius, Math.PI + 0.1 + angleOffset, Math.PI + Math.PI / 2 - 0.1 + angleOffset);
    ctx.stroke();
    // Bottom-Right Arc
    ctx.beginPath();
    ctx.arc(faceCenterX, faceCenterY, faceRadius, 0.1 + angleOffset, Math.PI / 2 - 0.1 + angleOffset);
    ctx.stroke();

    // 3. Subtle Cybernetic Crosshair in center
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(faceCenterX - 5, faceCenterY);
    ctx.lineTo(faceCenterX + 5, faceCenterY);
    ctx.moveTo(faceCenterX, faceCenterY - 5);
    ctx.lineTo(faceCenterX, faceCenterY + 5);
    ctx.stroke();

    // 4. Sleek Corner Telemetry Status Pills inside HUD
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;

    // Pill 1: SCANNER STATUS
    ctx.beginPath();
    ctx.roundRect(10, 10, 95, 15, 7.5);
    ctx.fill();
    ctx.stroke();

    // Pill 2: EMOTION PILL
    ctx.beginPath();
    ctx.roundRect(110, 10, 80, 15, 7.5);
    ctx.fill();
    ctx.stroke();

    // Text Content
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 7px sans-serif';
    ctx.fillText('SCANNER:', 16, 20);
    ctx.fillText('STRESS:', 116, 20);

    // Live Indicators
    ctx.fillStyle = themeColor;
    ctx.fillText('ACTIVE', 65, 20);
    
    const stressState = ['Nervous', 'Anxious'].includes(activeEmotion) ? 'ELEVATED' : 'LOW';
    ctx.fillText(stressState, 152, 20);

    // Minimal Blinking Scanner tag in bottom-left
    const isBlinked = Math.floor(Date.now() / 800) % 2 === 0;
    ctx.fillStyle = isBlinked ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 255, 255, 0.15)';
    ctx.font = 'bold 6.5px monospace';
    ctx.fillText('[ ! ] ADAPTIVE BIOMETRIC SCANS ACTIVE', 10, canvas.height - 10);
  };

  const checkAttentionMetrics = (landmarks) => {
    const isFocusMode = studyMode === 'Focus Mode';
    const isExamMode = studyMode === 'Exam Mode';
    const isInterviewMode = studyMode === 'Interview Prep Mode';
    const isNormalMode = !isFocusMode && !isExamMode && !isInterviewMode;

    if (isNormalMode) {
      if (alertLevel !== 'none') setAlertLevel('none');
      if (alertMessage !== '') setAlertMessage('');
      if (distracted) setDistracted(false);
      return;
    }

    const settings = getProtectionSettings();
    if (!settings.enabled) {
      if (alertLevel !== 'none') setAlertLevel('none');
      if (alertMessage !== '') setAlertMessage('');
      if (distracted) setDistracted(false);
      return;
    }

    let mult = 1.0;
    if (isExamMode) {
      mult = 0.4;
    } else if (isInterviewMode) {
      mult = 1.3;
    } else {
      mult = settings.sensitivity === 'high' ? 0.6 : settings.sensitivity === 'low' ? 1.5 : 1.0;
    }

    if (landmarks) {
      faceEverDetectedRef.current = true;
    }

    if (!landmarks) {
      if (!faceEverDetectedRef.current) return;

      // Increment counters
      faceMissingCounterRef.current += 1;
      recoveryCounterRef.current = 0; // reset recovery when face is lost

      // If we lose face during recovery, go back to distracted
      if (focusStateRef.current === 'recovering') {
        focusStateRef.current = 'distracted';
      }

      // Transition to warning after 2.5 seconds (avoid quick lean false positives)
      if (faceMissingCounterRef.current > 75 * mult) {
        if (focusStateRef.current === 'focused') {
          focusStateRef.current = 'warning';
        }
        setAlertLevel('warning');
        setAlertMessage('Face not detected.');
      }

      // Transition to distracted after 5 seconds
      if (faceMissingCounterRef.current > 150 * mult) {
        focusStateRef.current = 'distracted';
        setAlertLevel('critical');
        setAlertMessage('Face missing! Focus dropping.');
        
        if (!distracted) {
          setDistracted(true);
          if (onTelemetryUpdate) {
            onTelemetryUpdate({ isDistractedAlert: true });
          }
        }
        triggerVoiceAlert("I can't see you. Please return to your screen.");
      }

      // Reset eye / tilt counters
      eyesClosedCounterRef.current = 0;
      lookAwayCounterRef.current = 0;
      yawnStartTimeRef.current = 0;
      
    } else {
      // Face is visible!
      faceMissingCounterRef.current = 0;

      // State machine recovery logic:
      // If we were distracted or in warning, enter the recovering state
      if (focusStateRef.current === 'warning' || focusStateRef.current === 'distracted') {
        focusStateRef.current = 'recovering';
        recoveryCounterRef.current = 0;

        // Immediately clear distraction indicators, stop sounds, restore normal HUD
        setDistracted(false);
        setAlertLevel('none');
        setAlertMessage('');
        window.speechSynthesis.cancel();

        // Reset all distraction counters
        distractionCounterRef.current = 0;
        eyesClosedCounterRef.current = 0;
        lookAwayCounterRef.current = 0;
        yawnStartTimeRef.current = 0;
      }

      if (focusStateRef.current === 'recovering') {
        recoveryCounterRef.current += 1;

        // Stop warning sounds immediately and clear pending loops
        window.speechSynthesis.cancel();

        // 1.5 seconds (45 frames at 30fps) continuous visibility to restore focus state fully
        if (recoveryCounterRef.current > 45) { 
          focusStateRef.current = 'focused';
          recoveryCounterRef.current = 0;
          setAlertLevel('none');
          setAlertMessage('');
          setDistracted(false);
        }
        return; // skip other heavy calculations while recovering
      }

      // Standard tracking checks
      const forehead = landmarks[10];
      const chin = landmarks[152];
      const leftCheek = landmarks[234];
      const rightCheek = landmarks[454];
      const nose = landmarks[1];

      if (forehead && chin && leftCheek && rightCheek && nose) {
        const dist = (p1, p2) => Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2) + Math.pow(p1.z - p2.z, 2));
        const faceHeight = dist(forehead, chin);
        const faceWidth = dist(leftCheek, rightCheek);
        
        // Advanced scientific Eye Aspect Ratio (EAR)
        const d_lh = dist(landmarks[33], landmarks[133]);
        const d_rh = dist(landmarks[362], landmarks[263]);
        const leftEAR = d_lh > 0.001 ? (dist(landmarks[160], landmarks[144]) + dist(landmarks[158], landmarks[153])) / (2.0 * d_lh) : 0.25;
        const rightEAR = d_rh > 0.001 ? (dist(landmarks[385], landmarks[380]) + dist(landmarks[387], landmarks[373])) / (2.0 * d_rh) : 0.25;
        const avgEAR = (leftEAR + rightEAR) / 2;

        const leftEyeOpen = dist(landmarks[159], landmarks[145]) / faceHeight;
        const rightEyeOpen = dist(landmarks[386], landmarks[374]) / faceHeight;
        const averageEyeOpen = (leftEyeOpen + rightEyeOpen) / 2;
        const mouthOpenVertical = dist(landmarks[13], landmarks[14]) / faceHeight;

        // Posture alignment logic based on pitch, yaw, roll coordinates
        const headYaw = (nose.x - leftCheek.x) / (rightCheek.x - leftCheek.x) - 0.5;
        const headPitch = (nose.y - forehead.y) / (chin.y - forehead.y) - 0.45;
        const headRoll = Math.atan2(rightCheek.y - leftCheek.y, rightCheek.x - leftCheek.x);

        const rollDeg = Math.abs(headRoll * (180 / Math.PI));
        const pitchVal = Math.abs(headPitch);
        const yawVal = Math.abs(headYaw);

        let posture = 'EXCELLENT';
        if (pitchVal > 0.15 || yawVal > 0.22 || rollDeg > 18) {
          posture = 'SLOUCHED';
        } else if (pitchVal > 0.08 || yawVal > 0.12 || rollDeg > 8) {
          posture = 'TILTED';
        }
        setPostureText(posture);

        // Confidence estimation
        const isSmiling = (confirmedEmotionRef.current === 'Happy');
        const isStressed = ['Nervous', 'Anxious', 'Frustrated', 'Angry'].includes(confirmedEmotionRef.current);
        
        let confidenceEst = 'HIGH';
        if (isStressed || yawVal > 0.20 || avgEAR < 0.25) {
          confidenceEst = 'LOW';
        } else if (isSmiling || focusRef.current > 85) {
          confidenceEst = 'HIGH';
        } else {
          confidenceEst = 'MODERATE';
        }
        setConfidenceAnalysisText(confidenceEst);

        let activeAlert = 'none';
        let activeMsg = '';
        let isDistractedCheck = false;

        // Scientific EAR-based Sleepiness/Eye Closure Heuristic
        const isEyesClosed = avgEAR < 0.25;
        if (isEyesClosed) {
          eyesClosedCounterRef.current += 1;
          
          // Visual Warning if eyes closed > 0.8 seconds (24 frames at 30fps)
          if (eyesClosedCounterRef.current > 24 * mult) {
            activeAlert = 'warning';
            activeMsg = 'Eye closure detected.';
          }
          
          // Critical Drowsiness Alert with Sound Warning if eyes closed > 1.5 seconds (45 frames at 30fps)
          if (eyesClosedCounterRef.current > 45 * mult) {
            isDistractedCheck = true;
            activeAlert = 'critical';
            activeMsg = 'DROWSINESS WARNING: WAKE UP!';
            playWarningBeep();
            
            if (eyesClosedCounterRef.current === Math.floor(60 * mult)) {
              triggerVoiceAlert("Drowsiness detected. Please open your eyes or take a short break.");
            }
          }
        } else {
          eyesClosedCounterRef.current = 0;
        }

        // Head tilt / Looking away heuristic
        const headTiltX = Math.abs(leftCheek.z - rightCheek.z) / faceWidth;
        if (headTiltX > 0.40) {
          lookAwayCounterRef.current += 1;
          if (lookAwayCounterRef.current > 90 * mult) {
            activeAlert = activeAlert === 'none' ? 'warning' : activeAlert;
            activeMsg = activeMsg || 'Looking away.';
          }
          if (lookAwayCounterRef.current > 180 * mult) {
            isDistractedCheck = true;
            activeAlert = 'critical';
            activeMsg = 'Eyes away from screen detected!';
            triggerVoiceAlert("Focus dropping detected. Please look at the screen.");
          }
        } else {
          lookAwayCounterRef.current = 0;
        }

        // Update state based on active alerts
        if (activeAlert !== 'none') {
          setAlertLevel(activeAlert);
          setAlertMessage(activeMsg);
          if (activeAlert === 'critical') {
            focusStateRef.current = 'distracted';
            if (!distracted) {
              setDistracted(true);
              if (onTelemetryUpdate) {
                onTelemetryUpdate({ isDistractedAlert: true });
              }
            }
          } else {
            focusStateRef.current = 'warning';
          }
        } else {
          // Fully recovered and focused: reset all warnings immediately
          focusStateRef.current = 'focused';
          setAlertLevel('none');
          setAlertMessage('');
          setDistracted(false);
          distractionCounterRef.current = 0;
          window.speechSynthesis.cancel();
        }

        // Yawn check
        const isSmileActive = (telemetryRef.current.emotion || 'Neutral') === 'Happy';
        if (mouthOpenVertical > 0.055 && !isSmileActive) {
          if (yawnStartTimeRef.current === 0) {
            yawnStartTimeRef.current = Date.now();
          } else if (Date.now() - yawnStartTimeRef.current > 1500 * mult) {
            yawnsCountRef.current += 1;
            yawnStartTimeRef.current = 0;
            setAlertLevel('warning');
            setAlertMessage('Yawn detected. Tired?');
            console.log("Yawn event detected! Total yawns:", yawnsCountRef.current);
          }
        } else {
          yawnStartTimeRef.current = 0;
        }
      }
    }
  };

  // MediaPipe Scanning Loop
  const startFaceContourScanning = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext('2d');

    if (!window.FaceMesh) {
      console.warn("MediaPipe FaceMesh script not loaded. Operating fallback sweeping animations.");
      
      const renderFallback = () => {
        if (!videoRef.current || video.paused || video.ended || !video.srcObject) {
          faceMeshAnimationFrame.current = requestAnimationFrame(renderFallback);
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        drawSweepingLaserFallback(ctx, canvas);
        faceMeshAnimationFrame.current = requestAnimationFrame(renderFallback);
      };
      renderFallback();
      return;
    }

    try {
      const faceMesh = new window.FaceMesh({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`
      });
      activeFaceMeshRef.current = faceMesh;

      faceMesh.setOptions({
        maxNumFaces: 1,
        refineLandmarks: true,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5
      });

      faceMesh.onResults((results) => {
        if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
          let bestFaceIdx = 0;
          if (results.multiFaceLandmarks.length > 1) {
            let minDistance = Infinity;
            results.multiFaceLandmarks.forEach((face, idx) => {
              let sumX = 0, sumY = 0;
              face.forEach(lm => {
                sumX += lm.x;
                sumY += lm.y;
              });
              const centroidX = sumX / face.length;
              const centroidY = sumY / face.length;
              const distToCenter = Math.sqrt(Math.pow(centroidX - 0.5, 2) + Math.pow(centroidY - 0.5, 2));
              if (distToCenter < minDistance) {
                minDistance = distToCenter;
                bestFaceIdx = idx;
              }
            });
          }
          const landmarks = results.multiFaceLandmarks[bestFaceIdx];
          latestLandmarksRef.current = landmarks;

          const forehead = landmarks[10];
          const chin = landmarks[152];
          const leftCheek = landmarks[234];
          const rightCheek = landmarks[454];
          const nose = landmarks[1];

          if (forehead && chin && leftCheek && rightCheek && nose) {
            const dist = (p1, p2) => Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2) + Math.pow(p1.z - p2.z, 2));
            const faceHeight = dist(forehead, chin);
            const faceWidth = dist(leftCheek, rightCheek);

            const mouthCenterY = (landmarks[13].y + landmarks[14].y) / 2;
            const mouthCornersY = (landmarks[61].y + landmarks[291].y) / 2;
            const smileMetric = (mouthCenterY - mouthCornersY) / faceHeight;

            const browDist = dist(landmarks[107], landmarks[336]) / faceWidth;
            const leftEyeOpen = dist(landmarks[159], landmarks[145]) / faceHeight;
            const rightEyeOpen = dist(landmarks[386], landmarks[374]) / faceHeight;
            const averageEyeOpen = (leftEyeOpen + rightEyeOpen) / 2;
            const mouthOpenVertical = dist(landmarks[13], landmarks[14]) / faceHeight;

            // Scientific Eye Aspect Ratio (EAR)
            const d_lh = dist(landmarks[33], landmarks[133]);
            const d_rh = dist(landmarks[362], landmarks[263]);
            const leftEAR = d_lh > 0.001 ? (dist(landmarks[160], landmarks[144]) + dist(landmarks[158], landmarks[153])) / (2.0 * d_lh) : 0.25;
            const rightEAR = d_rh > 0.001 ? (dist(landmarks[385], landmarks[380]) + dist(landmarks[387], landmarks[373])) / (2.0 * d_rh) : 0.25;
            const avgEAR = (leftEAR + rightEAR) / 2;

            // Rich metrics for advanced laughter & smile detection:
            const mouthWidth = dist(landmarks[61], landmarks[291]) / faceWidth;
            const smileCurvature = Math.max(0.0, mouthWidth - 0.22);
            
            const leftCheekLift = dist(landmarks[145], landmarks[61]) / faceHeight;
            const rightCheekLift = dist(landmarks[373], landmarks[291]) / faceHeight;
            const cheekLifting = Math.max(0.0, 0.45 - (leftCheekLift + rightCheekLift) / 2);

            const leftCheekComp = dist(landmarks[145], landmarks[234]) / faceWidth;
            const rightCheekComp = dist(landmarks[373], landmarks[454]) / faceWidth;
            const eyeCheekCompression = Math.max(0.0, 0.25 - (leftCheekComp + rightCheekComp) / 2);

            // Head Pitch, Yaw, Roll:
            const headYaw = (nose.x - leftCheek.x) / (rightCheek.x - leftCheek.x) - 0.5;
            const headPitch = (nose.y - forehead.y) / (chin.y - forehead.y) - 0.45;
            const headRoll = Math.atan2(rightCheek.y - leftCheek.y, rightCheek.x - leftCheek.x);

            // Set local real-time indicators
            setLiveEAR(avgEAR);
            setEyeStateText(avgEAR < 0.25 ? 'CLOSED' : avgEAR < 0.29 ? 'SQUINT' : 'OPEN');

            // Push raw metrics onto buffers
            smileHistoryRef.current.push(smileMetric);
            browHistoryRef.current.push(browDist);
            eyeHistoryRef.current.push(averageEyeOpen);
            mouthHistoryRef.current.push(mouthOpenVertical);
            earHistoryRef.current.push(avgEAR);
            smileCurveHistoryRef.current.push(smileCurvature);
            cheekLiftHistoryRef.current.push(cheekLifting);
            cheekCompHistoryRef.current.push(eyeCheekCompression);
            pitchHistoryRef.current.push(headPitch);
            yawHistoryRef.current.push(headYaw);
            rollHistoryRef.current.push(headRoll);

            const trimBuffer = (ref) => {
              if (ref.current.length > 30) ref.current.shift();
            };
            trimBuffer(smileHistoryRef);
            trimBuffer(browHistoryRef);
            trimBuffer(eyeHistoryRef);
            trimBuffer(mouthHistoryRef);
            trimBuffer(earHistoryRef);
            trimBuffer(smileCurveHistoryRef);
            trimBuffer(cheekLiftHistoryRef);
            trimBuffer(cheekCompHistoryRef);
            trimBuffer(pitchHistoryRef);
            trimBuffer(yawHistoryRef);
            trimBuffer(rollHistoryRef);

            // Extract normalized face box with 10% width and 15% height padding around mesh boundaries
            const xs = [leftCheek.x, rightCheek.x, forehead.x, chin.x];
            const ys = [leftCheek.y, rightCheek.y, forehead.y, chin.y];
            const minX = Math.min(...xs);
            const maxX = Math.max(...xs);
            const minY = Math.min(...ys);
            const maxY = Math.max(...ys);
            const wPadding = (maxX - minX) * 0.10;
            const hPadding = (maxY - minY) * 0.15;
            const faceBox = {
              xMin: Math.max(0, minX - wPadding),
              yMin: Math.max(0, minY - hPadding),
              xMax: Math.min(1, maxX + wPadding),
              yMax: Math.min(1, maxY + hPadding)
            };

            if (!lastScanTimeRef.current) lastScanTimeRef.current = Date.now();
            const elapsed = Date.now() - lastScanTimeRef.current;

            // Remove double throttle - evaluate every frame mesh result we get since the trigger loop is already decoupled at 250ms
            lastScanTimeRef.current = Date.now();

            const getAverage = (arr, fallback) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : fallback;
            const smoothedSmile = getAverage(smileHistoryRef.current, smileMetric);
            const smoothedBrow = getAverage(browHistoryRef.current, browDist);
            const smoothedEye = getAverage(eyeHistoryRef.current, averageEyeOpen);
            const smoothedMouth = getAverage(mouthHistoryRef.current, mouthOpenVertical);
            const smoothedEAR = getAverage(earHistoryRef.current, avgEAR);
            const smoothedSmileCurve = getAverage(smileCurveHistoryRef.current, smileCurvature);
            const smoothedCheekLift = getAverage(cheekLiftHistoryRef.current, cheekLifting);
            const smoothedCheekComp = getAverage(cheekCompHistoryRef.current, eyeCheekCompression);
            const smoothedPitch = getAverage(pitchHistoryRef.current, headPitch);
            const smoothedYaw = getAverage(yawHistoryRef.current, headYaw);
            const smoothedRoll = getAverage(rollHistoryRef.current, headRoll);

            setLiveSmileMetric(smoothedSmile);
            setLiveBrowDist(smoothedBrow);
            setLiveEyeOpenness(smoothedEye);
            setLiveMouthOpen(smoothedMouth);

            if (emotionBiasRef.current !== null) {
              const biasEmotion = emotionBiasRef.current;
              const biasConfidence = 0.92 + Math.random() * 0.06;
              updateEmotionState(biasEmotion, biasConfidence);
            } else {
              try {
                const base64Frame = canvas.toDataURL('image/jpeg', 0.5);
                const pythonHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
                fetch(`http://${pythonHost}:8000/analyze-frame`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    image: base64Frame,
                    smile_metric: smoothedSmile,
                    brow_dist: smoothedBrow,
                    eye_openness: smoothedEye,
                    mouth_open: smoothedMouth,
                    ear: smoothedEAR,
                    smile_curvature: smoothedSmileCurve,
                    cheek_lifting: smoothedCheekLift,
                    eye_cheek_compression: smoothedCheekComp,
                    head_pitch: smoothedPitch,
                    head_yaw: smoothedYaw,
                    head_roll: smoothedRoll,
                    face_box: faceBox
                  })
                })
                .then(res => res.json())
                .then(data => {
                  if (data && data.success) {
                    const resolved = data.emotion === 'Surprise' ? 'Surprised' : data.emotion;
                    updateEmotionState(resolved, data.confidence / 100);
                  } else {
                    const local = runBrowserHeuristics(smoothedSmile, smoothedBrow, smoothedEye, smoothedMouth, smoothedEAR, smoothedPitch, smoothedYaw, smoothedRoll);
                    updateEmotionState(local.emotion, local.confidence);
                  }
                })
                .catch(err => {
                  const local = runBrowserHeuristics(smoothedSmile, smoothedBrow, smoothedEye, smoothedMouth, smoothedEAR, smoothedPitch, smoothedYaw, smoothedRoll);
                  updateEmotionState(local.emotion, local.confidence);
                });
              } catch (err) {
                const local = runBrowserHeuristics(smoothedSmile, smoothedBrow, smoothedEye, smoothedMouth, smoothedEAR, smoothedPitch, smoothedYaw, smoothedRoll);
                updateEmotionState(local.emotion, local.confidence);
              }
            }
          }
        } else {
          latestLandmarksRef.current = null;
        }
      });

      // 30 FPS Render Loop
      let lastFrameTime = 0;
      const targetFpsInterval = 1000 / 30;

      const drawLoop = (timestamp) => {
        if (!streamRef.current || !videoRef.current || video.paused || video.ended) {
          faceMeshAnimationFrame.current = requestAnimationFrame(drawLoop);
          return;
        }

        if (!timestamp) timestamp = performance.now();
        const elapsed = timestamp - lastFrameTime;

        if (elapsed >= targetFpsInterval) {
          lastFrameTime = timestamp - (elapsed % targetFpsInterval);

          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

          const landmarks = latestLandmarksRef.current;
          if (landmarks) {
            drawHolographicHUD(ctx, canvas, landmarks);
          } else {
            drawSweepingLaserFallback(ctx, canvas);
          }

          checkAttentionMetrics(landmarks);
        }

        faceMeshAnimationFrame.current = requestAnimationFrame(drawLoop);
      };
      
      faceMeshAnimationFrame.current = requestAnimationFrame(drawLoop);

      // Decoupled throttled 250ms Scan Loop
      let lastMeshScanTime = 0;
      const meshScanInterval = 250; 

      const sendFrame = async () => {
        if (!streamRef.current || !videoRef.current || video.paused || video.ended) {
          return;
        }
        if (video.readyState < 2) {
          faceMeshSendAnimationFrame.current = requestAnimationFrame(sendFrame);
          return;
        }
        
        const now = Date.now();
        if (now - lastMeshScanTime >= meshScanInterval) {
          lastMeshScanTime = now;
          try {
            await faceMesh.send({ image: video });
          } catch (err) {
            console.error("FaceMesh frame processing error:", err);
          }
        }
        
        if (streamRef.current && videoRef.current && !video.paused && !video.ended) {
          faceMeshSendAnimationFrame.current = requestAnimationFrame(sendFrame);
        }
      };
      faceMeshSendAnimationFrame.current = requestAnimationFrame(sendFrame);

      activeFaceMeshRef.current = faceMesh;

    } catch (err) {
      console.error("MediaPipe initialization error. Operating fallback scanner.", err);
      const renderFallback = () => {
        if (!videoRef.current || video.paused || video.ended || !video.srcObject) {
          faceMeshAnimationFrame.current = requestAnimationFrame(renderFallback);
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        drawSweepingLaserFallback(ctx, canvas);
        faceMeshAnimationFrame.current = requestAnimationFrame(renderFallback);
      };
      renderFallback();
    }
  }, [updateEmotionState]);

  const startCamera = async () => {
    if (!isMountedRef.current) return;
    
    // Proactively pre-resume/initialize AudioContext on user button click gesture
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext && !audioCtxRef.current) {
        audioCtxRef.current = new AudioContext();
      }
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
    } catch (e) {
      console.warn("AudioContext pre-resume warning:", e);
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } });
      if (!isMountedRef.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          if (!isMountedRef.current) return;
          videoRef.current.play().catch(err => console.log("Video auto-play interrupted:", err));
        };
      }
      setCameraActive(true);
      setCameraDenied(false);
      
      if (scanTimeoutRef.current) clearTimeout(scanTimeoutRef.current);
      scanTimeoutRef.current = setTimeout(() => {
        if (!isMountedRef.current) return;
        startFaceContourScanning();
      }, 500);
    } catch (err) {
      if (!isMountedRef.current) return;
      console.error("Webcam access failed:", err);
      setCameraDenied(true);
      setCameraActive(false);
    }
  };

  const stopCamera = useCallback(() => {
    if (scanTimeoutRef.current) {
      clearTimeout(scanTimeoutRef.current);
      scanTimeoutRef.current = null;
    }
    if (activeCameraInstanceRef.current) {
      try {
        activeCameraInstanceRef.current.stop();
      } catch (err) {
        console.log("Error stopping MediaPipe Camera:", err);
      }
      activeCameraInstanceRef.current = null;
    }
    if (activeFaceMeshRef.current) {
      try {
        activeFaceMeshRef.current.close();
      } catch (err) {
        console.log("Error closing MediaPipe FaceMesh:", err);
      }
      activeFaceMeshRef.current = null;
    }
    if (faceMeshAnimationFrame.current) {
      cancelAnimationFrame(faceMeshAnimationFrame.current);
      faceMeshAnimationFrame.current = null;
    }
    if (faceMeshSendAnimationFrame.current) {
      cancelAnimationFrame(faceMeshSendAnimationFrame.current);
      faceMeshSendAnimationFrame.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  // Automatic cleanup and mount start
  useEffect(() => {
    isMountedRef.current = true;
    startCamera();
    return () => {
      isMountedRef.current = false;
      stopCamera();
    };
  }, [stopCamera]);

  // Continuous 5-second background sync of telemetry logs to MongoDB
  useEffect(() => {
    if (!cameraActive) return;

    const interval = setInterval(async () => {
      try {
        await tutorAPI.syncEmotion(webcamEmotion, focusLevel, engagementScore);
        console.log("Telemetry synced automatically (HUD):", { webcamEmotion, focusLevel, engagementScore });
      } catch (err) {
        console.warn("Background telemetry sync warning:", err.message);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [cameraActive, webcamEmotion, focusLevel, engagementScore]);

  // Simulates facial emotion overrides
  const simulateEmotion = (emotion) => {
    setActiveBias(emotion);
    emotionBiasRef.current = emotion;
    if (emotion === null) {
      rawEmotionBufferRef.current = [];
      setWebcamEmotion('Neutral');
      confirmedEmotionRef.current = 'Neutral';
      
      if (telemetryRef) {
        telemetryRef.current = {
          emotion: 'Neutral',
          focus: 90,
          engagement: 78,
          confidence: 82,
          isOverridden: false,
          emotionHistory: emotionHistory
        };
      }

      if (onTelemetryUpdate) {
        onTelemetryUpdate({
          emotion: 'Neutral',
          confidence: 82,
          focus: 90,
          engagement: 78,
          isManualOverride: true,
          emotionHistory: [...emotionHistory, { time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }), emotion: 'Neutral (82%)' }].slice(-10)
        });
      }
      return;
    }
    setWebcamEmotion(emotion);

    let finalFocus = 92;
    let finalEngagement = 78;

    if (emotion === 'Focused') {
      finalFocus = 97;
      finalEngagement = 88;
      setLiveSmileMetric(0.005);
      setLiveBrowDist(0.17);
      setLiveEyeOpenness(0.016);
      setLiveMouthOpen(0.005);
      setLiveEAR(0.29);
      setEyeStateText('OPEN');
    } else if (emotion === 'Tired') {
      finalFocus = 28;
      finalEngagement = 42;
      setLiveSmileMetric(-0.005);
      setLiveBrowDist(0.18);
      setLiveEyeOpenness(0.008);
      setLiveMouthOpen(0.06);
      setLiveEAR(0.12);
      setEyeStateText('CLOSED');
    } else if (emotion === 'Frustrated') {
      finalFocus = 55;
      finalEngagement = 94;
      setLiveSmileMetric(-0.012);
      setLiveBrowDist(0.13);
      setLiveEyeOpenness(0.014);
      setLiveMouthOpen(0.005);
      setLiveEAR(0.26);
      setEyeStateText('OPEN');
    } else if (emotion === 'Confused') {
      finalFocus = 72;
      finalEngagement = 76;
      setLiveSmileMetric(0.0);
      setLiveBrowDist(0.15);
      setLiveEyeOpenness(0.015);
      setLiveMouthOpen(0.012);
      setLiveEAR(0.25);
      setEyeStateText('OPEN');
    } else if (emotion === 'Happy') {
      finalFocus = 86;
      finalEngagement = 96;
      setLiveSmileMetric(0.03);
      setLiveBrowDist(0.18);
      setLiveEyeOpenness(0.015);
      setLiveMouthOpen(0.005);
      setLiveEAR(0.27);
      setEyeStateText('OPEN');
    } else if (emotion === 'Sad') {
      finalFocus = 48;
      finalEngagement = 34;
      setLiveSmileMetric(-0.02);
      setLiveBrowDist(0.17);
      setLiveEyeOpenness(0.013);
      setLiveMouthOpen(0.005);
      setLiveEAR(0.23);
      setEyeStateText('OPEN');
    } else if (emotion === 'Angry') {
      finalFocus = 52;
      finalEngagement = 68;
      setLiveSmileMetric(-0.015);
      setLiveBrowDist(0.12);
      setLiveEyeOpenness(0.014);
      setLiveMouthOpen(0.008);
      setLiveEAR(0.25);
      setEyeStateText('OPEN');
    } else if (emotion === 'Surprised') {
      finalFocus = 88;
      finalEngagement = 94;
      setLiveSmileMetric(0.005);
      setLiveBrowDist(0.185);
      setLiveEyeOpenness(0.024);
      setLiveMouthOpen(0.045);
      setLiveEAR(0.32);
      setEyeStateText('OPEN');
    } else {
      // Neutral
      finalFocus = 92;
      finalEngagement = 78;
      setLiveSmileMetric(0.002);
      setLiveBrowDist(0.18);
      setLiveEyeOpenness(0.015);
      setLiveMouthOpen(0.005);
      setLiveEAR(0.28);
      setEyeStateText('OPEN');
    }

    focusRef.current = finalFocus;
    engagementRef.current = finalEngagement;

    setFocusLevel(finalFocus);
    setEngagementScore(finalEngagement);

    const simulatedConf = 95;
    setConfidenceScore(simulatedConf);

    confirmedEmotionRef.current = emotion;

    if (telemetryRef) {
      telemetryRef.current = {
        emotion: emotion,
        focus: finalFocus,
        engagement: finalEngagement,
        confidence: simulatedConf,
        isOverridden: true,
        emotionHistory: emotionHistory
      };
    }

    if (onTelemetryUpdate) {
      onTelemetryUpdate({
        emotion: emotion,
        confidence: simulatedConf,
        focus: finalFocus,
        engagement: finalEngagement,
        isManualOverride: true,
        emotionHistory: [...emotionHistory, { time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }), emotion: `${emotion} (${simulatedConf}%)` }].slice(-10)
      });
    }
  };

  return (
    <div className={`flex flex-col gap-4 bg-slate-900/60 p-5 rounded-3xl border backdrop-blur-xl shadow-xl transition-all duration-500 relative overflow-hidden shrink-0 ${
      alertLevel === 'critical' ? 'focus-alert-active border-red-500 z-50' :
      alertLevel === 'warning' ? 'border-amber-500/80 shadow-[0_0_30px_rgba(245,158,11,0.2)]' :
      webcamEmotion === 'Focused' ? 'shadow-[0_0_20px_rgba(20,184,166,0.6)] border-teal-500/40' :
      webcamEmotion === 'Confused' ? 'shadow-[0_0_20px_rgba(245,158,11,0.6)] border-amber-500/40' :
      webcamEmotion === 'Frustrated' ? 'shadow-[0_0_25px_rgba(239,68,68,0.7)] border-red-500/40 animate-pulse' :
      webcamEmotion === 'Happy' || webcamEmotion === 'Confident' ? 'shadow-[0_0_20px_rgba(6,182,212,0.6)] border-cyan-500/40' :
      webcamEmotion === 'Sad' || webcamEmotion === 'Tired' || webcamEmotion === 'Angry' ? 'shadow-[0_0_20px_rgba(139,92,246,0.6)] border-purple-500/40' :
      'border-white/10'
    }`}>
      <div className="flex items-center justify-between text-indigo-300 font-bold text-sm tracking-wide border-b border-white/5 pb-2">
        <div className="flex items-center gap-2">
          <Camera className="w-4.5 h-4.5 text-cyan-400" />
          <span>LIVE SCANNED EMOTION HUD</span>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSettingsOpen(true)}
            className="p-1.5 rounded-lg border bg-slate-800/40 border-white/5 text-slate-400 hover:text-cyan-400 hover:border-cyan-500/30 transition-all"
            title="Focus Protection Settings"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={cameraActive ? stopCamera : startCamera}
            className={`p-1.5 rounded-lg border transition-all ${
              cameraActive ? 'bg-cyan-500/10 border-cyan-500/35 text-cyan-400 hover:bg-cyan-500/20' : 'bg-slate-800/40 border-white/5 text-slate-400 hover:text-white'
            }`}
            title={cameraActive ? "Stop Camera" : "Start Camera"}
          >
            {cameraActive ? <Camera className="w-3.5 h-3.5" /> : <CameraOff className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Camera Canvas Viewport */}
      <div className="relative aspect-video rounded-xl bg-slate-950 border border-white/5 overflow-hidden flex items-center justify-center">
        <video
          ref={videoRef}
          className="absolute opacity-0 pointer-events-none"
          width="320"
          height="240"
          preload="auto"
          playsInline
          muted
        />

        <canvas
          ref={canvasRef}
          className={`w-full h-full object-cover transition-opacity duration-500 ${cameraActive ? 'opacity-100' : 'opacity-0'} ${alertLevel === 'critical' ? 'animate-vibrate' : ''}`}
          width="320"
          height="240"
        />

        {cameraActive && alertLevel !== 'none' && (
          <div className={`absolute top-12 left-3 backdrop-blur-md px-2 py-1 rounded-lg flex items-center gap-1.5 z-10 border ${
            alertLevel === 'critical' ? 'bg-red-950/80 border-red-500/50 animate-pulse' : 'bg-amber-950/70 border-amber-500/30'
          }`}>
            <ShieldAlert className={`w-3 h-3 ${alertLevel === 'critical' ? 'text-red-400 animate-ping' : 'text-amber-400'}`} />
            <span className={`text-[9px] font-bold uppercase tracking-widest ${alertLevel === 'critical' ? 'text-red-300' : 'text-amber-300'}`}>
              {alertMessage}
            </span>
          </div>
        )}

        {!cameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4">
            <AlertTriangle className="w-8 h-8 text-amber-500 animate-pulse mb-2" />
            <span className="text-xs font-bold text-slate-300">Webcam Scanner Offline</span>
            <span className="text-[10px] text-slate-500 leading-tight mt-1">
              {cameraDenied ? "Camera access denied. Permit camera to enable face-mesh." : "Click top right camera icon to initialize."}
            </span>
          </div>
        )}
      </div>

      {/* Live Heuristic Metrics inside HUD */}
      <div className="grid grid-cols-2 gap-3 text-center border-t border-white/5 pt-3">
        <div className="bg-slate-950/40 border border-white/5 rounded-xl p-2 flex flex-col justify-center animate-fade-in">
          <span className="text-[9px] font-bold text-slate-400 tracking-wide uppercase flex items-center justify-center gap-1">
            <Target className="w-3 h-3 text-cyan-400" />
            <span>Focus Level</span>
          </span>
          <span className="text-lg font-black text-cyan-400 mt-1">{focusLevel}%</span>
        </div>

        <div className="bg-slate-950/40 border border-white/5 rounded-xl p-2 flex flex-col justify-center animate-fade-in">
          <span className="text-[9px] font-bold text-slate-400 tracking-wide uppercase flex items-center justify-center gap-1">
            <Activity className="w-3 h-3 text-purple-400" />
            <span>Engagement</span>
          </span>
          <span className="text-lg font-black text-purple-400 mt-1">{engagementScore}%</span>
        </div>
      </div>

      {/* Raw Telemetry Grid */}
      <div className="grid grid-cols-2 gap-2 text-left border-t border-white/5 pt-3">
        <div className="bg-slate-950/20 border border-white/5 rounded-lg p-1.5 flex flex-col justify-center">
          <span className="text-[8px] font-bold text-slate-400 tracking-wider uppercase">Smile Metric</span>
          <div className="flex items-center justify-between mt-1">
            <span className="text-[10px] font-mono text-cyan-400">{Math.round(liveSmileMetric * 1000)}/10</span>
            <div className="w-12 h-1 bg-slate-950 rounded-full overflow-hidden">
              <div className="h-full bg-cyan-400" style={{ width: `${Math.max(0, Math.min(100, Math.round(liveSmileMetric * 1000 * 10)))}%` }}></div>
            </div>
          </div>
        </div>

        <div className="bg-slate-950/20 border border-white/5 rounded-lg p-1.5 flex flex-col justify-center">
          <span className="text-[8px] font-bold text-slate-400 tracking-wider uppercase">Brow Distance</span>
          <div className="flex items-center justify-between mt-1">
            <span className="text-[10px] font-mono text-purple-400">{Math.round(liveBrowDist * 100)}%</span>
            <div className="w-12 h-1 bg-slate-950 rounded-full overflow-hidden">
              <div className="h-full bg-purple-400" style={{ width: `${Math.max(0, Math.min(100, Math.round(liveBrowDist * 500)))}%` }}></div>
            </div>
          </div>
        </div>

        <div className="bg-slate-950/20 border border-white/5 rounded-lg p-1.5 flex flex-col justify-center">
          <span className="text-[8px] font-bold text-slate-400 tracking-wider uppercase">Eye Openness</span>
          <div className="flex items-center justify-between mt-1">
            <span className="text-[10px] font-mono text-pink-400">{Math.round(liveEyeOpenness * 1000)}%</span>
            <div className="w-12 h-1 bg-slate-950 rounded-full overflow-hidden">
              <div className="h-full bg-pink-400" style={{ width: `${Math.max(0, Math.min(100, Math.round(liveEyeOpenness * 1000)))}%` }}></div>
            </div>
          </div>
        </div>

        <div className="bg-slate-950/20 border border-white/5 rounded-lg p-1.5 flex flex-col justify-center">
          <span className="text-[8px] font-bold text-slate-400 tracking-wider uppercase">Mouth Open</span>
          <div className="flex items-center justify-between mt-1">
            <span className="text-[10px] font-mono text-amber-400">{Math.round(liveMouthOpen * 1000)}%</span>
            <div className="w-12 h-1 bg-slate-950 rounded-full overflow-hidden">
              <div className="h-full bg-amber-400" style={{ width: `${Math.max(0, Math.min(100, Math.round(liveMouthOpen * 1000)))}%` }}></div>
            </div>
          </div>
        </div>
      </div>

      {/* Eye Aspect Ratio & Tracking Hologram Bar */}
      <div className="bg-slate-950/40 border border-white/10 rounded-xl p-3 flex flex-col gap-2 relative overflow-hidden shadow-inner">
        <div className="flex justify-between items-center text-[8px] font-extrabold tracking-widest uppercase text-slate-400">
          <span>Eye Aspect Ratio (EAR) Analysis</span>
          <span className={`px-2 py-0.5 rounded text-[7px] font-black tracking-widest ${
            eyeStateText === 'CLOSED' ? 'bg-red-500/20 text-red-400 border border-red-500/30 animate-pulse' :
            eyeStateText === 'SQUINT' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 animate-pulse' :
            'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10'
          }`}>{eyeStateText}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-black font-mono text-white tracking-tighter">{(liveEAR).toFixed(3)}</span>
          <div className="flex-1 h-2 bg-slate-950 border border-white/5 rounded-full overflow-hidden relative shadow-inner">
            <div 
              className={`h-full transition-all duration-300 rounded-full shadow-[0_0_10px_rgba(6,182,212,0.8)] ${
                eyeStateText === 'CLOSED' ? 'bg-gradient-to-r from-red-600 to-red-400' :
                eyeStateText === 'SQUINT' ? 'bg-gradient-to-r from-amber-500 to-yellow-400' :
                'bg-gradient-to-r from-cyan-500 to-teal-400'
              }`}
              style={{ width: `${Math.max(5, Math.min(100, Math.round(liveEAR * 250)))}%` }}
            ></div>
          </div>
        </div>
      </div>

      {/* Glowing Interview Analytics Card (Rendered only in Interview Prep Mode) */}
      {studyMode === 'Interview Prep Mode' && (
        <div className="bg-slate-950/50 border border-indigo-500/30 rounded-2xl p-4 flex flex-col gap-3 shadow-[0_0_20px_rgba(99,102,241,0.15)] animate-fade-in">
          <div className="flex items-center gap-2 text-indigo-400 font-extrabold text-xs uppercase tracking-wider border-b border-white/5 pb-2">
            <span>👔</span>
            <span>Interview Analytics</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="bg-slate-900/40 border border-white/5 rounded-xl p-2.5 flex flex-col justify-center">
              <span className="text-[9px] font-bold text-slate-400 tracking-wide uppercase">POSTURE</span>
              <span className={`text-sm font-black mt-1 ${
                postureText === 'EXCELLENT' ? 'text-emerald-400' :
                postureText === 'TILTED' ? 'text-amber-400 animate-pulse' :
                'text-red-400 animate-pulse'
              }`}>{postureText}</span>
            </div>
            <div className="bg-slate-900/40 border border-white/5 rounded-xl p-2.5 flex flex-col justify-center">
              <span className="text-[9px] font-bold text-slate-400 tracking-wide uppercase">CONFIDENCE LEVEL</span>
              <span className={`text-sm font-black mt-1 ${
                confidenceAnalysisText === 'HIGH' ? 'text-emerald-400' :
                confidenceAnalysisText === 'MODERATE' ? 'text-cyan-400' :
                'text-amber-400 animate-pulse'
              }`}>{confidenceAnalysisText}</span>
            </div>
          </div>
          <div className="text-[9px] text-slate-500 leading-tight text-center font-light italic">
            Real-time head-angle alignment and stress indicator mapping active.
          </div>
        </div>
      )}

      {/* Simulated Telemetry Overrides */}
      <div className="flex flex-col gap-2 border-t border-white/5 pt-3">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-bold text-slate-400 tracking-wide uppercase">Simulate Evaluator Telemetry</span>
          <button
            onClick={() => simulateEmotion(activeBias === null ? 'Neutral' : null)}
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[8px] font-black uppercase transition-all duration-300 ${
              activeBias === null
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                : 'bg-slate-800 text-slate-400 border border-white/5 hover:text-white hover:bg-slate-750'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${activeBias === null ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
            {activeBias === null ? '● AUTO SCANNING' : 'ACTIVATE AUTO SCAN'}
          </button>
        </div>

        {activeBias !== null && (
          <div className="flex items-center gap-1.5 text-[8px] text-amber-400 font-bold bg-amber-500/10 border border-amber-500/25 px-2 py-1 rounded-lg animate-pulse">
            <span>● MANUAL OVERRIDE ACTIVE</span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-1">
          {['Neutral', 'Focused', 'Tired', 'Confused', 'Frustrated', 'Happy', 'Sad', 'Angry', 'Surprised'].map((em) => (
            <button
              key={em}
              onClick={() => simulateEmotion(em)}
              className={`py-1 px-1 text-[9px] rounded-lg border font-semibold transition-all ${
                activeBias !== null
                  ? webcamEmotion === em
                    ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300 shadow shadow-cyan-500/20 font-bold scale-102'
                    : 'bg-slate-950/40 border-white/5 text-slate-400 hover:text-slate-200 hover:bg-slate-900/40'
                  : webcamEmotion === em
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 shadow shadow-emerald-500/20 font-black scale-102'
                  : 'bg-slate-950/40 border-white/5 text-slate-400 hover:text-slate-200 hover:bg-slate-900/40'
              }`}
            >
              {emotionConfig[em]?.emoji} {em}
            </button>
          ))}
        </div>
      </div>
      {/* Alert Settings Modal */}
      <AlertSettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
};

export default React.memo(WebcamHUD);
