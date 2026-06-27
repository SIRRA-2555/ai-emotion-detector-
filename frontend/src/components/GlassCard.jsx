import React, { useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

const GlassCard = ({ children, className = '', onClick, delay = 0 }) => {
  const cardRef = useRef(null);

  // High performance, zero-rerender mouse tracking
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  // Physics-based spring config for premium, organic response
  const springConfig = { damping: 22, stiffness: 200, mass: 0.6 };

  // 3D rotation angles mapping
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [10, -10]), springConfig);
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-10, 10]), springConfig);

  // Reflection glare movement
  const glareX = useSpring(useTransform(mouseX, [-0.5, 0.5], [0, 100]), springConfig);
  const glareY = useSpring(useTransform(mouseY, [-0.5, 0.5], [0, 100]), springConfig);
  const glareOpacity = useSpring(0, springConfig);

  // specularity style
  const glareStyle = {
    background: useTransform(
      [glareX, glareY],
      ([xVal, yVal]) => `radial-gradient(circle at ${xVal}% ${yVal}%, rgba(255, 255, 255, 0.15) 0%, transparent 60%)`
    ),
    opacity: glareOpacity
  };

  const handleMouseMove = (e) => {
    const el = cardRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    // Normalizing mouse coordinates relative to center: range [-0.5, 0.5]
    const relativeX = (e.clientX - rect.left) / width - 0.5;
    const relativeY = (e.clientY - rect.top) / height - 0.5;

    mouseX.set(relativeX);
    mouseY.set(relativeY);
    glareOpacity.set(1);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
    glareOpacity.set(0);
  };

  return (
    <div
      style={{ perspective: 1000 }}
      className={`relative ${onClick ? 'cursor-pointer' : ''}`}
    >
      <motion.div
        ref={cardRef}
        initial={{ opacity: 0, y: 25 }}
        animate={{ opacity: 1, y: 0 }}
        style={{
          rotateX,
          rotateY,
          transformStyle: 'preserve-3d',
          willChange: 'transform'
        }}
        transition={{ duration: 0.6, delay, ease: [0.25, 1, 0.5, 1] }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={onClick}
        className={`glass-panel glass-panel-hover rounded-2xl p-6 relative overflow-hidden backdrop-blur-md transition-shadow duration-300 ${className}`}
      >
        {/* Specular glare dynamic highlight overlay */}
        <motion.div 
          style={glareStyle} 
          className="absolute inset-0 pointer-events-none z-10" 
        />

        {/* Decorative cyber grid corner highlight */}
        <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 blur-2xl rounded-full -mr-6 -mt-6"></div>
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-purple-500/5 blur-2xl rounded-full -ml-6 -mb-6"></div>
        
        {/* Child elements rendered in preserve-3d context */}
        <div style={{ transform: 'translateZ(10px)' }} className="relative z-20">
          {children}
        </div>
      </motion.div>
    </div>
  );
};

export default GlassCard;
