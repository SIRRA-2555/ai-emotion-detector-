import React, { useEffect, useRef } from 'react';

const ParticleBackground = () => {
  const canvasRef = useRef(null);
  const mouseRef = useRef({ x: null, y: null, radius: 160 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let animationFrameId;
    let particlesArray = [];

    // Colors: neon cyan, bright purple, neon pink/rose
    const colors = [
      'rgba(6, 182, 212, ',   // Cyan
      'rgba(168, 85, 247, ',  // Purple
      'rgba(99, 102, 241, ',  // Indigo
      'rgba(236, 72, 153, '   // Pink
    ];

    // Set canvas dimensions with high-DPI/Retina support
    const setDimensions = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.scale(dpr, dpr);
    };

    setDimensions();

    class Particle {
      constructor() {
        this.x = Math.random() * window.innerWidth;
        this.y = Math.random() * window.innerHeight;
        // Direction vectors
        this.vx = (Math.random() - 0.5) * 0.4;
        this.vy = (Math.random() - 0.5) * 0.4;
        this.size = Math.random() * 1.8 + 0.8; // slightly smaller for crisp looks
        // Pick a base neon color palette
        this.colorBase = colors[Math.floor(Math.random() * colors.length)];
        this.opacity = Math.random() * 0.35 + 0.15; // 0.15 to 0.5
      }

      draw() {
        // Fast dual-pass glow simulation (hundreds of times faster than shadowBlur)
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * 2.2, 0, Math.PI * 2, false);
        ctx.fillStyle = `${this.colorBase}${this.opacity * 0.22})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2, false);
        ctx.fillStyle = `${this.colorBase}${this.opacity})`;
        ctx.fill();
      }

      update() {
        // Move particle
        this.x += this.vx;
        this.y += this.vy;

        // Bounce off screen boundaries
        if (this.x < 0 || this.x > window.innerWidth) this.vx = -this.vx;
        if (this.y < 0 || this.y > window.innerHeight) this.vy = -this.vy;

        // Mouse interaction (repulsion physics)
        if (mouseRef.current.x !== null && mouseRef.current.y !== null) {
          const dx = this.x - mouseRef.current.x;
          const dy = this.y - mouseRef.current.y;
          const distSq = dx * dx + dy * dy;
          const radiusSq = mouseRef.current.radius * mouseRef.current.radius;

          if (distSq < radiusSq) {
            const distance = Math.sqrt(distSq);
            if (distance > 0) {
              const force = (mouseRef.current.radius - distance) / mouseRef.current.radius;
              // Generate a normalized push vector
              const pushX = (dx / distance) * force * 1.2;
              const pushY = (dy / distance) * force * 1.2;

              this.x += pushX;
              this.y += pushY;
            }
          }
        }
      }
    }

    // Populate particles based on screen area density
    const init = () => {
      particlesArray = [];
      const densityMultiplier = 0.035; // slightly lower density for high performance
      const numberOfParticles = Math.min(65, Math.floor((window.innerWidth * window.innerHeight) * (densityMultiplier / 1000)));

      for (let i = 0; i < numberOfParticles; i++) {
        particlesArray.push(new Particle());
      }
    };

    init();

    // Draw connecting lines with dynamic gradients
    const drawConnections = () => {
      const maxDistance = 110;
      const maxDistSq = maxDistance * maxDistance;

      for (let a = 0; a < particlesArray.length; a++) {
        for (let b = a + 1; b < particlesArray.length; b++) {
          const dx = particlesArray[a].x - particlesArray[b].x;
          const dy = particlesArray[a].y - particlesArray[b].y;
          const distSq = dx * dx + dy * dy;

          // Highly optimized: perform squared check first. Saves thousands of Math.sqrt operations per frame!
          if (distSq < maxDistSq) {
            const distance = Math.sqrt(distSq);
            // Calculate opacity: closer particles = brighter line
            const lineOpacity = (1 - distance / maxDistance) * 0.1;
            
            ctx.beginPath();
            ctx.moveTo(particlesArray[a].x, particlesArray[a].y);
            ctx.lineTo(particlesArray[b].x, particlesArray[b].y);
            
            // Standard linear connecting line
            ctx.strokeStyle = `rgba(99, 102, 241, ${lineOpacity})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }
    };

    // Main animation loop
    let isTyping = false;
    let isScrolling = false;
    let scrollTimeout;

    const handleFocusIn = (e) => {
      if (e.target && (
        e.target.tagName === 'INPUT' || 
        e.target.tagName === 'TEXTAREA' || 
        e.target.isContentEditable
      )) {
        isTyping = true;
      }
    };

    const handleFocusOut = () => {
      isTyping = false;
    };

    const handleScroll = () => {
      isScrolling = true;
      clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(() => {
        isScrolling = false;
      }, 100);
    };

    const animate = () => {
      // Freeze all drawing/calculations during scrolling and typing to prioritize input responsiveness
      if (!isTyping && !isScrolling) {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

        for (let i = 0; i < particlesArray.length; i++) {
          particlesArray[i].update();
          particlesArray[i].draw();
        }

        drawConnections();
      }
      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    // Event Handlers
    const handleMouseMove = (e) => {
      mouseRef.current.x = e.clientX;
      mouseRef.current.y = e.clientY;
    };

    const handleMouseLeave = () => {
      mouseRef.current.x = null;
      mouseRef.current.y = null;
    };

    const handleResize = () => {
      setDimensions();
      init();
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mouseleave', handleMouseLeave, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('focusin', handleFocusIn, { passive: true });
    window.addEventListener('focusout', handleFocusOut, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('focusout', handleFocusOut);
      window.removeEventListener('scroll', handleScroll);
      clearTimeout(scrollTimeout);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none -z-20 block bg-transparent"
    />
  );
};

export default ParticleBackground;
