"use client";

import { useEffect, useRef } from "react";
import {
  getSeasonalParticleRadiusRange,
  getSeasonalParticleTheme,
  type SeasonalParticleShape,
} from "@/lib/seasonal-particles";
import type { SeasonalCampaignKey } from "@/lib/seasonal-campaign";

type Particle = {
  x: number;
  y: number;
  radius: number;
  shape: SeasonalParticleShape;
  color: string;
  speed: number;
  sway: number;
  phase: number;
  spin: number;
  angle: number;
  alpha: number;
  twinkle: number;
};

function drawStar(
  context: CanvasRenderingContext2D,
  radius: number,
  pointCount: number,
  innerRatio: number,
) {
  context.beginPath();
  for (let point = 0; point < pointCount * 2; point += 1) {
    const angle = point * Math.PI / pointCount - Math.PI / 2;
    const pointRadius = point % 2 === 0 ? radius : radius * innerRatio;
    const x = Math.cos(angle) * pointRadius;
    const y = Math.sin(angle) * pointRadius;
    if (point === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.closePath();
  context.fill();
}

function drawSnowflake(context: CanvasRenderingContext2D, radius: number) {
  context.beginPath();
  for (let arm = 0; arm < 6; arm += 1) {
    const angle = arm * Math.PI / 3;
    const endX = Math.cos(angle) * radius;
    const endY = Math.sin(angle) * radius;
    context.moveTo(0, 0);
    context.lineTo(endX, endY);

    for (const direction of [-1, 1]) {
      const branchX = Math.cos(angle) * radius * 0.62;
      const branchY = Math.sin(angle) * radius * 0.62;
      const branchAngle = angle + direction * 0.72;
      context.moveTo(branchX, branchY);
      context.lineTo(
        branchX - Math.cos(branchAngle) * radius * 0.34,
        branchY - Math.sin(branchAngle) * radius * 0.34,
      );
    }
  }
  context.lineWidth = Math.max(0.65, radius * 0.16);
  context.lineCap = "round";
  context.stroke();
}

function drawMapleLeaf(context: CanvasRenderingContext2D, radius: number) {
  const points = [
    [-0.08, -1], [0.12, -0.55], [0.58, -0.8], [0.47, -0.35],
    [0.95, -0.2], [0.58, 0.1], [0.65, 0.55], [0.25, 0.38],
    [0, 1], [-0.25, 0.38], [-0.65, 0.55], [-0.58, 0.1],
    [-0.95, -0.2], [-0.47, -0.35], [-0.58, -0.8], [-0.12, -0.55],
  ];
  context.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) context.moveTo(x * radius, y * radius);
    else context.lineTo(x * radius, y * radius);
  });
  context.closePath();
  context.fill();
}

function drawSakuraBlossom(context: CanvasRenderingContext2D, radius: number) {
  for (let petal = 0; petal < 5; petal += 1) {
    context.save();
    context.rotate(petal * Math.PI * 2 / 5);
    context.beginPath();
    context.moveTo(0, 0);
    context.bezierCurveTo(-radius * 0.48, -radius * 0.3, -radius * 0.4, -radius, 0, -radius);
    context.bezierCurveTo(radius * 0.4, -radius, radius * 0.48, -radius * 0.3, 0, 0);
    context.fill();
    context.restore();
  }
  context.beginPath();
  context.fillStyle = "#F4D58A";
  context.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
  context.fill();
}

function drawBat(context: CanvasRenderingContext2D, radius: number) {
  context.beginPath();
  context.moveTo(-radius, -radius * 0.12);
  context.lineTo(-radius * 0.72, -radius * 0.6);
  context.lineTo(-radius * 0.3, -radius * 0.32);
  context.quadraticCurveTo(0, -radius * 0.78, radius * 0.3, -radius * 0.32);
  context.lineTo(radius * 0.72, -radius * 0.6);
  context.lineTo(radius, -radius * 0.12);
  context.lineTo(radius * 0.58, radius * 0.12);
  context.quadraticCurveTo(radius * 0.28, radius * 0.58, 0, radius * 0.2);
  context.quadraticCurveTo(-radius * 0.28, radius * 0.58, -radius * 0.58, radius * 0.12);
  context.closePath();
  context.fill();
}

export function HomeSparkleRain({ season }: { season: SeasonalCampaignKey }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const region = canvas?.parentElement;
    const context = canvas?.getContext("2d");
    if (!canvas || !region || !context) return;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    const effectTop = 0;
    let effectBottom = 0;
    let pixelRatio = 1;
    const particles: Particle[] = [];
    let frameId = 0;
    let previousTime = 0;
    let lastDrawTime = 0;
    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    const theme = getSeasonalParticleTheme(season);
    const particleCount = isMobile ? theme.count.mobile : theme.count.desktop;
    const frameInterval = isMobile ? 1000 / 30 : 1000 / 45;

    const makeParticle = (fromTop: boolean): Particle => {
      const shape = theme.shapes[Math.floor(Math.random() * theme.shapes.length)];
      const isFallingShape = shape === "maple-leaf" || shape === "sakura-blossom" || shape === "bat";
      const [minRadius, maxRadius] = getSeasonalParticleRadiusRange(shape, season);
      const radius = minRadius + Math.random() * (maxRadius - minRadius);
      return {
        x: Math.random() * width,
        y: fromTop
          ? effectTop - radius - Math.random() * 8
          : effectTop + Math.random() * Math.max(1, effectBottom - effectTop),
        radius,
        shape,
        color: theme.colors[Math.floor(Math.random() * theme.colors.length)],
        speed: 12 + Math.random() * 24,
        sway: (isFallingShape ? 16 : 4) + Math.random() * (isFallingShape ? 24 : 14),
        phase: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * (isFallingShape ? 2.2 : 1.2),
        angle: Math.random() * Math.PI,
        alpha: 0.68 + Math.random() * 0.26,
        twinkle: 1.5 + Math.random() * 2.5,
      };
    };

    const resize = () => {
      pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
      width = region.clientWidth;
      height = region.clientHeight;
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
      context.strokeStyle = particle.color;
      context.shadowColor = particle.color;
      context.shadowBlur = particle.radius * 2.1;
      context.rotate(particle.angle);

      if (particle.shape === "snowflake") {
        drawSnowflake(context, particle.radius);
      } else if (particle.shape === "maple-leaf") {
        drawMapleLeaf(context, particle.radius);
      } else if (particle.shape === "sakura-blossom") {
        drawSakuraBlossom(context, particle.radius);
      } else if (particle.shape === "bat") {
        drawBat(context, particle.radius);
      } else if (particle.shape === "sun-glint" || particle.shape === "star" || particle.shape === "ice-crystal") {
        const pointCount = particle.shape === "sun-glint" || particle.shape === "ice-crystal" ? 4 : 8;
        const innerRatio = particle.shape === "ice-crystal" ? 0.22 : 0.38;
        context.globalAlpha *= 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(time * particle.twinkle + particle.phase));
        drawStar(context, particle.radius, pointCount, innerRatio);
      } else {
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
      if (prefersReducedMotion) {
        context.clearRect(0, 0, width, height);
        particles.forEach((particle) => drawParticle(particle, 0));
        return;
      }
      if (!frameId) {
        previousTime = 0;
        lastDrawTime = 0;
        frameId = window.requestAnimationFrame(animate);
      }
    };

    const updateVisibility = () => {
      const bounds = region.getBoundingClientRect();
      const isVisible = bounds.bottom > 0 && bounds.top < window.innerHeight;
      canvas.style.opacity = isVisible ? "1" : "0";

      if (!isVisible || document.hidden) stop();
      else start();
    };

    const handleResize = () => {
      resize();
      updateVisibility();
    };

    resize();
    const regionObserver = new ResizeObserver(handleResize);
    regionObserver.observe(region);
    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("scroll", updateVisibility, { passive: true });
    document.addEventListener("visibilitychange", updateVisibility);
    updateVisibility();

    return () => {
      stop();
      regionObserver.disconnect();
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", updateVisibility);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, [season]);

  return <canvas ref={canvasRef} className="home-sparkle-rain" data-season={season} aria-hidden="true" />;
}
