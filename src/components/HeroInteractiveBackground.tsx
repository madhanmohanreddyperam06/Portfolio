import React, { useEffect, useRef } from 'react';
import { useTheme } from '../contexts/ThemeContext';

interface HeroInteractiveBackgroundProps {
  sectionRef: React.RefObject<HTMLElement | null>;
  started?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseVx: number;
  baseVy: number;
  size: number;
  baseAlpha: number;
  pulsePhase: number;
  pulseSpeed: number;
  type: 'crimson' | 'bright' | 'ambient';
}

interface DataPacket {
  p1: number;
  p2: number;
  progress: number;
  speed: number;
  color: string;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  speed: number;
  alpha: number;
}

const PARTICLE_COUNT = 95;
const MAX_CONNECT_DISTANCE = 135;
const MOUSE_RADIUS = 190;
const ACCENT_COLOR_DARK = '255, 255, 255';
const ACCENT_COLOR_LIGHT = '15, 23, 42';

export default function HeroInteractiveBackground({
  sectionRef,
  started = true,
}: HeroInteractiveBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useTheme();
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let animationFrameId: number;
    let isVisible = true;
    let width = 0;
    let height = 0;
    let dpr = 1;

    // Mouse coordinates (relative to canvas)
    const mouse = {
      x: -1000,
      y: -1000,
      lerpX: -1000,
      lerpY: -1000,
      isActive: false,
      normalizedX: 0.5,
      normalizedY: 0.5,
    };

    // Shockwaves triggered by click
    const shockwaves: Shockwave[] = [];

    // Data packets travelling along connections
    const packets: DataPacket[] = [];

    // Resize handler with High-DPI support
    const handleResize = () => {
      const rect = section.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.scale(dpr, dpr);
    };

    handleResize();

    // Initialize particles across canvas area
    const particles: Particle[] = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const speedMagnitude = 0.2 + Math.random() * 0.35;
      const angle = Math.random() * Math.PI * 2;
      const isCrimson = Math.random() < 0.26;
      const isBright = !isCrimson && Math.random() < 0.35;

      particles.push({
        x: Math.random() * (width || window.innerWidth),
        y: Math.random() * (height || window.innerHeight),
        vx: Math.cos(angle) * speedMagnitude,
        vy: Math.sin(angle) * speedMagnitude,
        baseVx: Math.cos(angle) * speedMagnitude,
        baseVy: Math.sin(angle) * speedMagnitude,
        size: isCrimson ? 2.4 + Math.random() * 1.6 : isBright ? 1.8 + Math.random() * 1.2 : 1.2 + Math.random() * 0.9,
        baseAlpha: isCrimson ? 0.85 : isBright ? 0.75 : 0.45,
        pulsePhase: Math.random() * Math.PI * 2,
        pulseSpeed: 0.02 + Math.random() * 0.03,
        type: isCrimson ? 'crimson' : isBright ? 'bright' : 'ambient',
      });
    }

    // Mouse Tracking Event Listeners on the Section
    const onMouseMove = (e: MouseEvent) => {
      const rect = section.getBoundingClientRect();
      const clientX = e.clientX - rect.left;
      const clientY = e.clientY - rect.top;

      mouse.x = clientX;
      mouse.y = clientY;
      mouse.isActive = true;
      mouse.normalizedX = Math.max(0, Math.min(1, clientX / width));
      mouse.normalizedY = Math.max(0, Math.min(1, clientY / height));

      if (mouse.lerpX < -500) {
        mouse.lerpX = clientX;
        mouse.lerpY = clientY;
      }
    };

    const onMouseEnter = (e: MouseEvent) => {
      const rect = section.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.lerpX = mouse.x;
      mouse.lerpY = mouse.y;
      mouse.isActive = true;
    };

    const onMouseLeave = () => {
      mouse.isActive = false;
    };

    const onClick = (e: MouseEvent) => {
      const rect = section.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;

      if (clickX >= 0 && clickX <= width && clickY >= 0 && clickY <= height) {
        shockwaves.push({
          x: clickX,
          y: clickY,
          radius: 0,
          maxRadius: Math.min(width, 340),
          speed: 6.5,
          alpha: 0.9,
        });

        // Spawn a burst of data packets on click
        for (let k = 0; k < 4; k++) {
          const p1 = Math.floor(Math.random() * particles.length);
          const p2 = Math.floor(Math.random() * particles.length);
          if (p1 !== p2) {
            packets.push({
              p1,
              p2,
              progress: 0,
              speed: 0.025 + Math.random() * 0.035,
              color: themeRef.current === 'dark'
                ? (Math.random() < 0.6 ? '#ffffff' : '#a1a1aa')
                : (Math.random() < 0.6 ? '#0f172a' : '#64748b'),
            });
          }
        }
      }
    };

    section.addEventListener('mousemove', onMouseMove, { passive: true });
    section.addEventListener('mouseenter', onMouseEnter, { passive: true });
    section.addEventListener('mouseleave', onMouseLeave, { passive: true });
    section.addEventListener('click', onClick, { passive: true });

    // IntersectionObserver to pause rendering when hero is not visible
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isVisible = entry.isIntersecting;
        });
      },
      { threshold: 0.05 }
    );
    observer.observe(section);

    // ResizeObserver to detect layout / dynamic viewport changes
    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });
    resizeObserver.observe(section);

    let time = 0;

    // Main 60-120fps Animation Loop
    const render = () => {
      animationFrameId = requestAnimationFrame(render);
      if (!isVisible || width <= 0 || height <= 0) return;

      time += 0.016;
      const isDark = themeRef.current === 'dark';
      const accentRgb = isDark ? ACCENT_COLOR_DARK : ACCENT_COLOR_LIGHT;

      // Smooth cursor lerp
      if (mouse.isActive) {
        mouse.lerpX += (mouse.x - mouse.lerpX) * 0.12;
        mouse.lerpY += (mouse.y - mouse.lerpY) * 0.12;
      } else {
        // Subtle ambient figure-eight cursor drift when idle
        const ambientX = width * 0.65 + Math.cos(time * 0.8) * (width * 0.18);
        const ambientY = height * 0.45 + Math.sin(time * 1.6) * (height * 0.15);
        mouse.lerpX += (ambientX - mouse.lerpX) * 0.03;
        mouse.lerpY += (ambientY - mouse.lerpY) * 0.03;
      }

      ctx.clearRect(0, 0, width, height);

      // ─── 1. Ambient Mouse Spotlight Glow ───
      if (mouse.lerpX > -200 && mouse.lerpX < width + 200) {
        const glowRadius = mouse.isActive ? 280 : 200;
        const spotlight = ctx.createRadialGradient(
          mouse.lerpX,
          mouse.lerpY,
          0,
          mouse.lerpX,
          mouse.lerpY,
          glowRadius
        );

        if (isDark) {
          spotlight.addColorStop(0, `rgba(${accentRgb}, 0.08)`);
          spotlight.addColorStop(0.35, `rgba(${accentRgb}, 0.03)`);
          spotlight.addColorStop(0.7, 'rgba(255, 255, 255, 0.01)');
          spotlight.addColorStop(1, 'transparent');
        } else {
          spotlight.addColorStop(0, `rgba(${accentRgb}, 0.06)`);
          spotlight.addColorStop(0.4, `rgba(${accentRgb}, 0.02)`);
          spotlight.addColorStop(0.75, 'rgba(15, 23, 42, 0.008)');
          spotlight.addColorStop(1, 'transparent');
        }

        ctx.fillStyle = spotlight;
        ctx.beginPath();
        ctx.arc(mouse.lerpX, mouse.lerpY, glowRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // ─── 2. Subtle Interactive Cyber Matrix / Dots Grid ───
      const gridSpacing = 68;
      const gridCols = Math.ceil(width / gridSpacing);
      const gridRows = Math.ceil(height / gridSpacing);
      const parallaxX = (mouse.normalizedX - 0.5) * 14;
      const parallaxY = (mouse.normalizedY - 0.5) * 14;

      ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.05)';
      for (let r = 0; r <= gridRows; r++) {
        for (let c = 0; c <= gridCols; c++) {
          const gx = c * gridSpacing + (parallaxX * (r / gridRows));
          const gy = r * gridSpacing + (parallaxY * (c / gridCols));

          // Distance from mouse to dot
          const dgmX = gx - mouse.lerpX;
          const dgmY = gy - mouse.lerpY;
          const distGridMouse = Math.sqrt(dgmX * dgmX + dgmY * dgmY);

          if (distGridMouse < 180) {
            const glowFactor = 1 - distGridMouse / 180;
            ctx.fillStyle = `rgba(${accentRgb}, ${0.1 + glowFactor * 0.25})`;
            ctx.fillRect(gx - 1, gy - 1, 2, 2);
            ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.05)';
          } else if ((r + c) % 3 === 0) {
            ctx.fillRect(gx, gy, 1, 1);
          }
        }
      }

      // ─── 3. Shockwaves Update & Render ───
      for (let s = shockwaves.length - 1; s >= 0; s--) {
        const sw = shockwaves[s];
        sw.radius += sw.speed;
        sw.alpha -= 0.022;

        if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) {
          shockwaves.splice(s, 1);
          continue;
        }

        ctx.save();
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${accentRgb}, ${sw.alpha * 0.7})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Inner soft wave
        if (sw.radius > 20) {
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, Math.max(0, sw.radius - 12), 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 255, 255, ${sw.alpha * 0.35})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();
      }

      // ─── 4. Particle Physics & Interaction ───
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        // Autonomous drift + subtle sine buoyancy
        p.x += p.vx + Math.sin(time + p.pulsePhase) * 0.12;
        p.y += p.vy + Math.cos(time + p.pulsePhase) * 0.12;

        // Friction dampening towards base velocity
        p.vx += (p.baseVx - p.vx) * 0.04;
        p.vy += (p.baseVy - p.vy) * 0.04;

        // Mouse Repulsion & Dynamic Deflection
        const dx = p.x - mouse.lerpX;
        const dy = p.y - mouse.lerpY;
        const distToMouse = Math.sqrt(dx * dx + dy * dy);

        if (distToMouse < MOUSE_RADIUS && distToMouse > 0.1) {
          const forceFactor = (1 - distToMouse / MOUSE_RADIUS);
          const pushForce = forceFactor * forceFactor * 2.8;
          p.vx += (dx / distToMouse) * pushForce;
          p.vy += (dy / distToMouse) * pushForce;
        }

        // Shockwave outward impulse
        for (let s = 0; s < shockwaves.length; s++) {
          const sw = shockwaves[s];
          const sdx = p.x - sw.x;
          const sdy = p.y - sw.y;
          const sdist = Math.sqrt(sdx * sdx + sdy * sdy);
          const ringDist = Math.abs(sdist - sw.radius);

          if (ringDist < 25 && sdist > 0.1) {
            const waveKick = (1 - ringDist / 25) * 4.5 * sw.alpha;
            p.vx += (sdx / sdist) * waveKick;
            p.vy += (sdy / sdist) * waveKick;
          }
        }

        // Boundary wrap with padding
        const pad = 35;
        if (p.x < -pad) p.x = width + pad;
        if (p.x > width + pad) p.x = -pad;
        if (p.y < -pad) p.y = height + pad;
        if (p.y > height + pad) p.y = -pad;
      }

      // ─── 5. Constellation Lines ───
      ctx.lineWidth = 1;
      const activePairs: Array<[number, number]> = [];

      for (let i = 0; i < particles.length; i++) {
        const p1 = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dx = p1.x - p2.x;
          const dy = p1.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < MAX_CONNECT_DISTANCE) {
            activePairs.push([i, j]);
            const alphaFactor = 1 - dist / MAX_CONNECT_DISTANCE;
            const hasCrimson = p1.type === 'crimson' || p2.type === 'crimson';

            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);

            if (hasCrimson) {
              const lineAlpha = (isDark ? 0.35 : 0.25) * alphaFactor;
              ctx.strokeStyle = `rgba(${accentRgb}, ${lineAlpha})`;
            } else {
              const lineAlpha = (isDark ? 0.12 : 0.08) * alphaFactor;
              ctx.strokeStyle = isDark
                ? `rgba(255, 255, 255, ${lineAlpha})`
                : `rgba(15, 23, 42, ${lineAlpha})`;
            }
            ctx.stroke();
          }
        }
      }

      // ─── 6. Laser / Connection Beams from Cursor to Nearest Nodes ───
      if (mouse.lerpX > -100 && mouse.lerpX < width + 100) {
        // Collect particles by distance to mouse
        const nearestNodes: Array<{ p: Particle; dist: number }> = [];
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const dx = p.x - mouse.lerpX;
          const dy = p.y - mouse.lerpY;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < MOUSE_RADIUS * 1.15) {
            nearestNodes.push({ p, dist });
          }
        }

        nearestNodes.sort((a, b) => a.dist - b.dist);
        const connectCount = Math.min(nearestNodes.length, 5);

        for (let k = 0; k < connectCount; k++) {
          const { p, dist } = nearestNodes[k];
          const beamAlpha = (1 - dist / (MOUSE_RADIUS * 1.15)) * (isDark ? 0.6 : 0.45);

          // Beam gradient from cursor to node
          const beamGrad = ctx.createLinearGradient(mouse.lerpX, mouse.lerpY, p.x, p.y);
          beamGrad.addColorStop(0, `rgba(${accentRgb}, ${beamAlpha * 1.1})`);
          beamGrad.addColorStop(1, isDark ? `rgba(255, 255, 255, ${beamAlpha * 0.7})` : `rgba(15, 23, 42, ${beamAlpha * 0.6})`);

          ctx.beginPath();
          ctx.moveTo(mouse.lerpX, mouse.lerpY);
          ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = beamGrad;
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Energy bead sliding along beam
          const beadT = (time * 1.8 + k * 0.25) % 1;
          const beadX = mouse.lerpX + (p.x - mouse.lerpX) * beadT;
          const beadY = mouse.lerpY + (p.y - mouse.lerpY) * beadT;

          ctx.beginPath();
          ctx.arc(beadX, beadY, 1.8, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${accentRgb}, ${beamAlpha * 1.3})`;
          ctx.fill();
        }
      }

      // ─── 7. Random Traveling Packets Across Constellation ───
      if (activePairs.length > 0 && Math.random() < 0.04 && packets.length < 8) {
        const randomPair = activePairs[Math.floor(Math.random() * activePairs.length)];
        packets.push({
          p1: randomPair[0],
          p2: randomPair[1],
          progress: 0,
          speed: 0.015 + Math.random() * 0.025,
          color: Math.random() < 0.55 ? (isDark ? '#ffffff' : '#0f172a') : (isDark ? '#d4d4d8' : '#64748b'),
        });
      }

      for (let k = packets.length - 1; k >= 0; k--) {
        const packet = packets[k];
        packet.progress += packet.speed;

        if (packet.progress >= 1 || !particles[packet.p1] || !particles[packet.p2]) {
          packets.splice(k, 1);
          continue;
        }

        const pA = particles[packet.p1];
        const pB = particles[packet.p2];
        const px = pA.x + (pB.x - pA.x) * packet.progress;
        const py = pA.y + (pB.y - pA.y) * packet.progress;

        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = packet.color;
        ctx.shadowColor = packet.color;
        ctx.shadowBlur = 6;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // ─── 8. Render Particles & Glowing Rings ───
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const pulse = Math.sin(time * 2 + p.pulsePhase);
        const dynamicAlpha = Math.min(1, Math.max(0.2, p.baseAlpha + pulse * 0.2));

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);

        if (p.type === 'crimson') {
          ctx.fillStyle = `rgba(${accentRgb}, ${dynamicAlpha})`;
          ctx.shadowColor = isDark ? 'rgba(255, 255, 255, 0.8)' : 'rgba(15, 23, 42, 0.4)';
          ctx.shadowBlur = 8;
          ctx.fill();
          ctx.shadowBlur = 0;

          // Outer delicate halo for select accent nodes
          if (p.size > 2.6) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 2.4, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(${accentRgb}, ${dynamicAlpha * 0.25})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        } else if (p.type === 'bright') {
          ctx.fillStyle = isDark
            ? `rgba(255, 255, 255, ${dynamicAlpha})`
            : `rgba(15, 23, 42, ${dynamicAlpha})`;
          ctx.fill();
        } else {
          ctx.fillStyle = isDark
            ? `rgba(255, 255, 255, ${dynamicAlpha * 0.5})`
            : `rgba(15, 23, 42, ${dynamicAlpha * 0.4})`;
          ctx.fill();
        }
      }

      // ─── 9. Interactive Micro-HUD Accents (Corner Cyber Coordinates) ───
      ctx.save();
      ctx.font = '9px monospace';
      ctx.letterSpacing = '1px';

      // Top right coordinate monitor
      const hudColor = isDark ? 'rgba(255, 255, 255, 0.25)' : 'rgba(15, 23, 42, 0.35)';
      const hudAccent = `rgba(${accentRgb}, 0.75)`;

      ctx.fillStyle = hudColor;
      const coordText = `SYS // X:${mouse.normalizedX.toFixed(2)} Y:${mouse.normalizedY.toFixed(2)}`;
      ctx.fillText(coordText, width - 150, 42);

      // Status indicator light
      ctx.beginPath();
      ctx.arc(width - 160, 39, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = mouse.isActive ? hudAccent : hudColor;
      ctx.fill();

      // Top right minimal corner brackets
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(15, 23, 42, 0.15)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(width - 50, 28);
      ctx.lineTo(width - 28, 28);
      ctx.lineTo(width - 28, 50);
      ctx.stroke();

      ctx.restore();
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      section.removeEventListener('mousemove', onMouseMove);
      section.removeEventListener('mouseenter', onMouseEnter);
      section.removeEventListener('mouseleave', onMouseLeave);
      section.removeEventListener('click', onClick);
      observer.disconnect();
      resizeObserver.disconnect();
    };
  }, [sectionRef]);

  return (
    <div
      className={`absolute inset-0 w-full h-full pointer-events-none transition-opacity duration-1000 ${
        started ? 'opacity-100' : 'opacity-0'
      }`}
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
      />
      {/* Subtle bottom vignette to ensure ultra-crisp typography contrast */}
      <div
        className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[var(--bg-base)] via-[var(--bg-base)]/50 to-transparent pointer-events-none"
      />
    </div>
  );
}

