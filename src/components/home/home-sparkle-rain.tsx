"use client";

import { useEffect, useRef } from "react";

type Particle = {
  x: number;
  y: number;
  radius: number;
  isStar: boolean;
  color: string;
  speed: number;
  sway: number;
  phase: number;
  spin: number;
  angle: number;
  alpha: number;
  twinkle: number;
};

const colors = ["#aab3bf", "#dce1e7", "#b89045", "#e7c978"];

export function HomeSparkleRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let width = 0;
    let height = 0;
    let effectTop = 0;
    let effectBottom = 0;
    let pixelRatio = 1;
    const particles: Particle[] = [];
    let frameId = 0;
    let previousTime = 0;
    let lastDrawTime = 0;
    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    const particleCount = isMobile ? 140 : 320;
    const frameInterval = isMobile ? 1000 / 30 : 1000 / 45;

    const makeParticle = (fromTop: boolean): Particle => {
      const isStar = Math.random() < 0.32;
      return {
        x: Math.random() * width,
        y: fromTop ? -20 - Math.random() * height * 0.3 : Math.random() * height,
        radius: isStar ? 3.2 + Math.random() * 1.5 : 1.2 + Math.random(),
        isStar,
        color: colors[Math.floor(Math.random() * colors.length)],
        speed: 12 + Math.random() * 24,
        sway: 4 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 1.6,
        angle: Math.random() * Math.PI,
        alpha: 0.68 + Math.random() * 0.25,
        twinkle: 1.5 + Math.random() * 2.5,
      };
    };

    const resize = () => {
      pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      effectBottom = height;
      canvas.width = width * pixelRatio;
      canvas.height = height * pixelRatio;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      while (particles.length < particleCount) particles.push(makeParticle(false));
      particles.length = particleCount;
    };

    const drawParticle = (particle: Particle, time: number) => {
      context.save();
      context.translate(particle.x, particle.y);
      context.globalAlpha = particle.alpha;
      context.fillStyle = particle.color;

      if (particle.isStar) {
        context.rotate(particle.angle);
        context.globalAlpha *= 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(time * particle.twinkle + particle.phase));
        context.shadowColor = particle.color;
        context.shadowBlur = particle.radius * 2.2;
        context.beginPath();
        for (let point = 0; point < 8; point += 1) {
          const angle = point * Math.PI / 4 - Math.PI / 2;
          const radius = point % 2 === 0 ? particle.radius : particle.radius * 0.36;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          if (point === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.closePath();
        context.fill();
      } else {
        context.shadowColor = particle.color;
        context.shadowBlur = particle.radius * 0.65;
        context.beginPath();
        context.arc(0, 0, particle.radius, 0, Math.PI * 2);
        context.fill();
      }

      context.restore();
    };

    const stop = () => {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
      context.clearRect(0, 0, width, height);
    };

    const animate = (now: number) => {
      if (now - lastDrawTime < frameInterval) {
        frameId = window.requestAnimationFrame(animate);
        return;
      }
      lastDrawTime = now;
      const delta = Math.min(0.05, (now - (previousTime || now)) / 1000);
      previousTime = now;
      const time = now / 1000;
      context.clearRect(0, 0, width, height);
      context.save();
      context.beginPath();
      context.rect(0, effectTop, width, effectBottom - effectTop);
      context.clip();

      for (const particle of particles) {
        particle.y += particle.speed * delta;
        particle.x += Math.sin(time * 0.8 + particle.phase) * particle.sway * delta;
        particle.angle += particle.spin * delta;
        if (particle.y - particle.radius > effectBottom) Object.assign(particle, makeParticle(true));
        drawParticle(particle, time);
      }

      context.restore();
      frameId = window.requestAnimationFrame(animate);
    };

    const start = () => {
      if (!frameId) {
        previousTime = 0;
        lastDrawTime = 0;
        frameId = window.requestAnimationFrame(animate);
      }
    };

    const updateVisibility = () => {
      const marker = document.querySelector<HTMLElement>("[data-sparkle-end]");
      const markerBounds = marker?.getBoundingClientRect();
      const headerBottom = document.getElementById("site-header")?.getBoundingClientRect().bottom ?? 0;
      effectTop = Math.min(height, Math.max(0, headerBottom));
      effectBottom = markerBounds ? Math.max(0, Math.min(height, markerBounds.bottom)) : 0;
      canvas.style.opacity = effectBottom > effectTop ? "1" : "0";

      if (effectBottom <= effectTop || document.hidden) stop();
      else start();
    };

    const handleResize = () => {
      resize();
      updateVisibility();
    };

    resize();
    canvas.style.opacity = "1";
    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("scroll", updateVisibility, { passive: true });
    document.addEventListener("visibilitychange", updateVisibility);
    updateVisibility();

    return () => {
      stop();
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", updateVisibility);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="home-sparkle-rain" aria-hidden="true" />;
}
