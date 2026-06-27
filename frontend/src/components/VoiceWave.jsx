import React, { useEffect, useRef } from 'react';

const VoiceWave = ({ isRecording = false, isPlaying = false }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let animationId;
    let phase = 0;

    const resizeCanvas = () => {
      canvas.width = canvas.parentElement.clientWidth * 2;
      canvas.height = 140; // Fixed visualizer height
      canvas.style.width = '100%';
      canvas.style.height = '70px';
      ctx.scale(2, 2);
    };

    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    const drawWave = (color, amplitude, frequency, phaseShift, lineWidth) => {
      ctx.beginPath();
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = color;

      const width = canvas.width / 2;
      const height = canvas.height / 2;
      const centerY = height / 2;

      for (let x = 0; x < width; x++) {
        // Apply smooth window function so waves taper off beautifully at the left and right edges
        const normalization = Math.sin((x / width) * Math.PI);
        const y = centerY + Math.sin(x * frequency + phaseShift) * amplitude * normalization;

        if (x === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    };

    const render = () => {
      const width = canvas.width / 2;
      const height = canvas.height / 2;
      
      ctx.clearRect(0, 0, width, height);
      
      // Update wave phase speed based on state
      let speed = 0.05;
      if (isRecording) speed = 0.15;
      if (isPlaying) speed = 0.08;
      phase += speed;

      if (isRecording) {
        // High energy glowing neon waves (Cyan & Magenta & Purple)
        drawWave('rgba(6, 182, 212, 0.7)', 25, 0.04, phase, 2);
        drawWave('rgba(236, 72, 153, 0.5)', 20, 0.03, phase + 2, 1.5);
        drawWave('rgba(99, 102, 241, 0.4)', 15, 0.05, phase - 2, 1);
      } else if (isPlaying) {
        // Gentle organic tutor voice waves (Indigo & Royal Blue)
        drawWave('rgba(99, 102, 241, 0.8)', 16, 0.025, phase, 2.5);
        drawWave('rgba(139, 92, 246, 0.45)', 12, 0.035, phase + 1, 1.5);
        drawWave('rgba(59, 130, 246, 0.3)', 8, 0.015, phase - 1, 1);
      } else {
        // Idle heartbeat-style pulsing indigo line
        const idlePulse = Math.sin(phase * 0.5) * 2 + 3;
        drawWave('rgba(99, 102, 241, 0.25)', idlePulse, 0.02, phase * 0.1, 1.5);
      }

      animationId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [isRecording, isPlaying]);

  return (
    <div className="relative w-full h-[70px] flex items-center justify-center rounded-xl overflow-hidden bg-slate-950/20 border border-white/5">
      {/* Background ambient glow matching states */}
      {isRecording && <div className="absolute inset-0 bg-cyan-500/5 blur-xl animate-pulse"></div>}
      {isPlaying && <div className="absolute inset-0 bg-indigo-500/5 blur-xl animate-pulse"></div>}
      
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};

export default VoiceWave;
