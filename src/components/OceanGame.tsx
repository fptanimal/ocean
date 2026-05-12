import React, { useRef, useEffect, useState } from 'react';
import { Anchor, Magnet, Hammer, Crosshair, Zap } from 'lucide-react';
import { Difficulty, GameItem, ItemType } from '../types';
import { LEVELS, TRASH_TYPES, ANIMAL_TYPES, OIL_WASTE } from '../constants';

interface OceanGameProps {
  difficulty: Difficulty;
  onUpdateScore: (score: number) => void;
  onUpdateCleanliness: (cleanliness: number) => void;
  onTimeTick: (time: number) => void;
  onGameOver: (score: number) => void;
  cleanliness: number;
  score: number;
  timer: number;
}

const OceanGame: React.FC<OceanGameProps> = ({
  difficulty,
  onUpdateScore,
  onUpdateCleanliness,
  onTimeTick,
  onGameOver,
  cleanliness,
  score,
  timer
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<{
    items: GameItem[];
    hookAngle: number;
    swingDirection: number;
    hookLength: number;
    hookState: 'swinging' | 'dropping' | 'pulling';
    caughtItem: GameItem | null;
    timer: number;
    lastTick: number;
    score: number;
    combo: number;
    isGameOver: boolean;
    boatX: number;
    targetBoatX: number;
    lastBoatX: number;
    lastSpawnTime: number;
    particles: { x: number, y: number, life: number, velX: number, velY: number }[];
    shoals: { x: number, y: number, vx: number, vy: number }[];
    anchorActiveUntil: number;
    magnetActiveUntil: number;
    hammerActiveUntil: number;
    rescueEventActive: boolean;
  }>({
    items: [],
    hookAngle: Math.PI / 2,
    swingDirection: 1,
    hookLength: 50,
    hookState: 'swinging',
    caughtItem: null,
    timer: 60,
    lastTick: Date.now(),
    score: 0,
    combo: 0,
    isGameOver: false,
    boatX: window.innerWidth / 2,
    targetWinchX: window.innerWidth / 2,
    winchX: window.innerWidth / 2,
    lastBoatX: window.innerWidth / 2,
    lastSpawnTime: Date.now(),
    particles: [],
    shoals: Array.from({ length: 10 }, () => ({
        x: Math.random() * window.innerWidth,
        y: 280 + Math.random() * (window.innerHeight - 400),
        vx: (Math.random() - 0.5) * 2,
        vy: (Math.random() - 0.5) * 1
    })),
    anchorActiveUntil: 0,
    magnetActiveUntil: 0,
    hammerActiveUntil: 0,
    rescueEventActive: false
  });

  const [rescueEvent, setRescueEvent] = useState<GameItem | null>(null);
  const [rescueClicks, setRescueClicks] = useState(0);
  const [cooldowns, setCooldowns] = useState({ anchor: 0, magnet: 0, hammer: 0, net: 0, injector: 0 });

  const config = LEVELS[difficulty];

  // Initialize items
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const width = window.innerWidth;
    const height = window.innerHeight - 80;
    canvas.width = width;
    canvas.height = height;
    engineRef.current.boatX = width / 2;
    engineRef.current.winchX = width / 2;
    engineRef.current.targetWinchX = width / 2;

    const items: GameItem[] = [];

    // Reduce Trash Count for better performance
    const trashMultiplier = 1.2; 
    for (let i = 0; i < config.trashCount * trashMultiplier; i++) {
        const type = TRASH_TYPES[Math.floor(Math.random() * TRASH_TYPES.length)];
        items.push({
            id: `trash-${i}`,
            x: Math.random() * (width - 100) + 50,
            y: Math.random() * (height - 350) + 300,
            type: 'trash',
            ...type,
            isCaught: false
        });
    }

    // Add Animals (Reduced)
    for (let i = 0; i < Math.floor(config.animalCount / 2); i++) {
        const type = ANIMAL_TYPES[Math.floor(Math.random() * ANIMAL_TYPES.length)];
        items.push({
            id: `animal-${i}`,
            x: Math.random() * (width - 100) + 50,
            y: Math.random() * (height - 350) + 300,
            type: 'animal',
            ...type,
            isCaught: false,
            velocityX: config.moveAnimals ? (Math.random() - 0.5) * 2 : 0
        });
    }

    // Add Oil
    for (let i = 0; i < config.oilCount; i++) {
        items.push({
            id: `oil-${i}`,
            x: Math.random() * (width - 100) + 50,
            y: Math.random() * (height - 350) + 300,
            type: 'oil',
            ...OIL_WASTE,
            isCaught: false
        });
    }

    // Rare Golden Fish
    items.push({
        id: 'golden-fish-init',
        x: Math.random() * width,
        y: height - 150,
        type: 'animal',
        label: 'Golden Fish',
        points: -500, // Very bad to catch!
        weight: 1.5,
        radius: 35,
        color: '#fbbf24',
        isCaught: false,
        velocityX: 4
    });

    engineRef.current.items = items;
    engineRef.current.lastSpawnTime = Date.now();
    engineRef.current.timer = 60;
    engineRef.current.score = 0;
    engineRef.current.hookState = 'swinging';
    engineRef.current.hookLength = 50;
    engineRef.current.caughtItem = null;
    engineRef.current.isGameOver = false;
  }, [difficulty, config]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;

    const update = () => {
      const e = engineRef.current;
      if (e.isGameOver || e.rescueEventActive) return;

      const now = Date.now();

    // Handle Timer
    if (now - e.lastTick >= 1000) {
      e.timer -= 1;
      onTimeTick(e.timer);
      e.lastTick = now;
      if (e.timer <= 0) {
        e.isGameOver = true;
        onGameOver(e.score);
        return;
      }
    }

    // Winch Movement (Winch moves along the boat)
    // Constrain it between the boat's edges
    const winchRange = 100; // Left and right from boat center
    const targetX = Math.max(e.boatX - winchRange, Math.min(e.boatX + winchRange, e.targetWinchX));
    e.winchX += (targetX - e.winchX) * 0.1;

    // Dynamic Spawning (Optimized for performance)
    if (now - e.lastSpawnTime > 5000 && e.items.length < 25) {
      e.lastSpawnTime = now;
      const width = canvas.width;
      const height = canvas.height;
      const isTrash = Math.random() > 0.35;
      if (isTrash) {
        const type = TRASH_TYPES[Math.floor(Math.random() * TRASH_TYPES.length)];
        e.items.push({
          id: `trash-spawned-${now}`,
          x: Math.random() > 0.5 ? -100 : width + 100,
          y: Math.random() * (height - 350) + 300,
          type: 'trash', ...type, isCaught: false, velocityX: (Math.random() - 0.5) * 2
        });
      } else {
        const type = ANIMAL_TYPES[Math.floor(Math.random() * ANIMAL_TYPES.length)];
        e.items.push({
          id: `animal-spawned-${now}`,
          x: Math.random() > 0.5 ? -100 : width + 100,
          y: Math.random() * (height - 350) + 300,
          type: 'animal', ...type, isCaught: false, velocityX: (Math.random() > 0.5 ? 2.5 : -2.5) * (1 + Math.random())
        });
      }
    }

      // Particles Update
      e.particles = e.particles.filter(p => {
        p.x += p.velX;
        p.y += p.velY;
        p.life -= 0.025;
        return p.life > 0;
      });

      const bobbing = Math.sin(Date.now() * 0.002) * 8;
      const SURFACE_Y = 130;
      const startY = SURFACE_Y + bobbing - 60;
      const hookX = e.winchX + Math.cos(e.hookAngle) * e.hookLength;
      const hookY = startY + Math.sin(e.hookAngle) * e.hookLength;

      // Shoal Scattering
      e.shoals.forEach(s => {
          const dx = s.x - hookX;
          const dy = s.y - hookY;
          const dist = Math.sqrt(dx*dx + dy*dy);
          if (dist < 100) {
              s.vx += (dx / dist) * 0.5;
              s.vy += (dy / dist) * 0.5;
          }
          s.x += s.vx;
          s.y += s.vy;
          s.vx *= 0.98; s.vy *= 0.98;
          s.vx += (Math.random() - 0.5) * 0.1;
          s.vy += (Math.random() - 0.5) * 0.05;
          if (s.x < 0) s.x = canvas.width;
          if (s.x > canvas.width) s.x = 0;
          if (s.y < 100) s.y = 100;
          if (s.y > canvas.height - 50) s.y = canvas.height - 50;
      });

      // Handle Hook Movement
      const isHammerActive = now < e.hammerActiveUntil;
      const isAnchorActive = now < e.anchorActiveUntil;
      
      const currentSwingSpeed = (isAnchorActive ? config.swingSpeed * 0.2 : config.swingSpeed * (1 + (e.score / 2000) * 0.2));
      const currentHookSpeed = isHammerActive ? config.hookSpeed * 2.5 : config.hookSpeed;

      if (e.hookState === 'swinging') {
        e.hookAngle += currentSwingSpeed * e.swingDirection;
        if (e.hookAngle > Math.PI - 0.4 || e.hookAngle < 0.4) {
          e.swingDirection *= -1;
        }
      } else if (e.hookState === 'dropping') {
        e.hookLength += currentHookSpeed;
        for (const item of e.items) {
          if (!item.isCaught) {
            const dist = Math.sqrt((hookX - item.x) ** 2 + (hookY - item.y) ** 2);
            if (dist < item.radius * (config.catchRadiusMultiplier || 1) + 15) {
              if (item.type === 'animal' && Math.random() > 0.4) {
                // Rescue Event
                e.rescueEventActive = true;
                setRescueEvent(item);
                setRescueClicks(0);
                e.caughtItem = item;
                e.hookState = 'pulling';
                break;
              } else {
                item.isCaught = true;
                e.caughtItem = item;
                e.hookState = 'pulling';
                // Particle Burst
                for(let i=0; i<8; i++) {
                  e.particles.push({
                      x: hookX, y: hookY, life: 1,
                      velX: (Math.random() - 0.5) * 4,
                      velY: (Math.random() - 0.5) * 4
                  });
                }
                break;
              }
            }
          }
        }
        if (hookX < 0 || hookX > canvas.width || hookY > canvas.height) {
          e.hookState = 'pulling';
        }
      } else if (e.hookState === 'pulling') {
        const pullSpeed = e.caughtItem ? currentHookSpeed / e.caughtItem.weight : currentHookSpeed;
        e.hookLength -= pullSpeed;

        if (e.hookLength <= 60) {
          e.hookLength = 50;
          e.hookState = 'swinging';
          if (e.caughtItem) {
            const item = e.caughtItem;
            onUpdateScore(item.points);
            e.score += item.points;
            if (item.type === 'trash') { onUpdateCleanliness(5); e.combo += 1; }
            else if (item.type === 'oil') { onUpdateCleanliness(10); }
            else { onUpdateCleanliness(-10); e.combo = 0; }
            e.items = e.items.filter(i => i.id !== item.id);
            e.caughtItem = null;
          }
        }
      }

      const isMagnetActive = now < e.magnetActiveUntil;

      e.items.forEach(item => {
        if (!item.isCaught) {
            if (isMagnetActive && item.type !== 'animal') {
              // Move trash towards hook
              const dx = hookX - item.x;
              const dy = hookY - item.y;
              const dist = Math.sqrt(dx*dx + dy*dy);
              if (dist < 400) { // Attraction range
                item.x += (dx / dist) * 3;
                item.y += (dy / dist) * 3;
              }
            }

            if (item.type === 'animal') {
                if (!item.velocityX) item.velocityX = (Math.random() > 0.5 ? 1.2 : -1.2) * (1.5 + Math.random());
                item.x += item.velocityX;
                item.y += Math.sin(Date.now() * 0.003 + item.x * 0.015) * 1.2;
                if (item.x < -150) item.x = canvas.width + 150;
                if (item.x > canvas.width + 150) item.x = -150;
            } else {
                // Harder trash movement
                if (!isMagnetActive) {
                  item.x += Math.sin(Date.now() * 0.0015 + item.y * 0.01) * 0.8;
                  item.y += Math.cos(Date.now() * 0.001 + item.x * 0.015) * 0.4;
                }
                if (!item.rotation) item.rotation = 0;
                item.rotation += 0.01;
            }
        }
      });
    };

    const draw = () => {
      const e = engineRef.current;
      const bobbing = Math.sin(Date.now() * 0.002) * 8;
      const boatX = e.boatX;
      const SURFACE_Y = 130;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // --- Water ---
      const r = Math.floor(10 + (25 - 10) * (cleanliness / 100)); // Darker
      const g = Math.floor(25 + (80 - 25) * (cleanliness / 100));
      const b = Math.floor(45 + (120 - 45) * (cleanliness / 100));
      const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
      gradient.addColorStop(0, `rgb(${r}, ${g}, ${b})`);
      gradient.addColorStop(1, `rgb(${Math.max(10, r-30)}, ${Math.max(10, g-30)}, ${Math.max(20, b-40)})`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Water Surface Waves
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, SURFACE_Y);
      for(let i=0; i<canvas.width; i+=40) {
          ctx.lineTo(i, SURFACE_Y + Math.sin(Date.now()*0.002 + i*0.01)*6);
      }
      ctx.stroke();
      ctx.restore();


      // floor caustics
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = 0.15;
      for(let i=0; i<canvas.width; i+=100) {
          for(let j=SURFACE_Y + 40; j<canvas.height; j+=100) {
              const pulse = Math.sin(Date.now() * 0.0008 + i + j) * 8;
              ctx.fillStyle = '#fff';
              ctx.beginPath();
              ctx.arc(i + pulse, j + pulse, 35 + pulse, 0, Math.PI*2);
              ctx.fill();
          }
      }
      ctx.restore();

      // Light Rays
      ctx.save();
      const rayCount = 10;
      const rayAlpha = (cleanliness / 100) * 0.1;
      for (let i = 0; i < rayCount; i++) {
        ctx.beginPath();
        const rayPos = (canvas.width / rayCount) * i + Math.sin(Date.now() * 0.0004 + i) * 120;
        const beamGrad = ctx.createLinearGradient(rayPos, SURFACE_Y, rayPos + 120, canvas.height);
        beamGrad.addColorStop(0, `rgba(255, 255, 255, ${rayAlpha})`);
        beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = beamGrad;
        ctx.moveTo(rayPos, SURFACE_Y); ctx.lineTo(rayPos + 90, SURFACE_Y); ctx.lineTo(rayPos - 250, canvas.height); ctx.lineTo(rayPos - 340, canvas.height); ctx.fill();
      }
      ctx.restore();

      // Shoals (Decorative Fish Silhouettes)
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      e.shoals.forEach((s, idx) => {
          ctx.save();
          ctx.translate(s.x, s.y);
          const angle = Math.atan2(s.vy, s.vx);
          ctx.rotate(angle);
          
          // Fish Body (Minnow shape)
          ctx.beginPath();
          ctx.moveTo(8, 0);
          ctx.quadraticCurveTo(0, 4, -8, 0);
          ctx.quadraticCurveTo(0, -4, 8, 0);
          ctx.fill();
          
          // Tiny Fins
          ctx.beginPath();
          ctx.moveTo(0, -2); ctx.lineTo(2, -5); ctx.lineTo(4, -2);
          ctx.fill();
          
          // Tail
          const tailWiggle = Math.sin(Date.now() * 0.02 + idx) * 3;
          ctx.beginPath();
          ctx.moveTo(-7, 0);
          ctx.lineTo(-11, -4 + tailWiggle);
          ctx.lineTo(-11, 4 - tailWiggle);
          ctx.closePath();
          ctx.fill();
          
          ctx.restore();
      });

      // Sand
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.moveTo(0, canvas.height - 40);
      for (let i = 0; i <= canvas.width; i += 40) ctx.lineTo(i, canvas.height - 40 + Math.sin(i * 0.015 + Date.now() * 0.001) * 8);
      ctx.lineTo(canvas.width, canvas.height); ctx.lineTo(0, canvas.height); ctx.fill();

      // Sea Grass
      ctx.save();
      for(let i=0; i<canvas.width; i+=100) {
          const h = 40 + Math.sin(i * 0.5) * 20;
          const sway = Math.sin(Date.now() * 0.001 + i) * 20;
          
          // Draw multiple blades per clump
          for(let j=0; j<3; j++) {
              const offsetX = (j - 1) * 8;
              const bladeH = h * (0.8 + Math.random() * 0.4);
              const bladeSway = sway * (1 + j * 0.1);
              
              ctx.strokeStyle = j === 1 ? '#166534' : '#15803d'; // Varying greens
              ctx.lineWidth = 6 - j;
              ctx.lineCap = 'round';
              
              ctx.beginPath();
              ctx.moveTo(i + offsetX, canvas.height - 40);
              ctx.quadraticCurveTo(
                  i + offsetX + bladeSway, 
                  canvas.height - 40 - bladeH/2, 
                  i + offsetX + bladeSway/2, 
                  canvas.height - 40 - bladeH
              );
              ctx.stroke();
              
              // Small leaves/details on the grass
              ctx.fillStyle = ctx.strokeStyle;
              ctx.beginPath();
              ctx.ellipse(i + offsetX + bladeSway/2, canvas.height - 40 - bladeH, 4, 8, Math.PI/4, 0, Math.PI*2);
              ctx.fill();
          }
      }
      ctx.restore();

      // Vortexes/Holes in the background
      ctx.save();
      const vortexes = [
          { x: canvas.width * 0.2, y: canvas.height * 0.5, r: 45 },
          { x: canvas.width * 0.5, y: canvas.height * 0.6, r: 35 },
          { x: canvas.width * 0.8, y: canvas.height * 0.55, r: 50 },
          { x: canvas.width * 0.1, y: canvas.height * 0.8, r: 40 },
          { x: canvas.width * 0.9, y: canvas.height * 0.85, r: 30 }
      ];
      vortexes.forEach((v, idx) => {
          ctx.save();
          ctx.translate(v.x, v.y);
          
          // Outer Glow (Reduced to prevent blocking view)
          const vortexGrad = ctx.createRadialGradient(0, 0, v.r * 0.3, 0, 0, v.r * 1.8);
          vortexGrad.addColorStop(0, '#000');
          vortexGrad.addColorStop(0.1, '#f59e0b'); 
          vortexGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.1)'); 
          vortexGrad.addColorStop(1, 'transparent');
          ctx.fillStyle = vortexGrad;
          ctx.beginPath(); ctx.arc(0, 0, v.r * 1.8, 0, Math.PI*2); ctx.fill();

          // Swirl effect lines
          ctx.rotate(Date.now() * 0.0008 * (idx % 2 === 0 ? 1 : -1));
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)';
          ctx.lineWidth = 1.5;
          for(let i=0; i<3; i++) {
              ctx.beginPath();
              ctx.arc(0, 0, v.r * (0.9 + i*0.2), i * (Math.PI/2), i * (Math.PI/2) + Math.PI/1.8, false);
              ctx.stroke();
          }

          // Dark center
          ctx.fillStyle = '#020617';
          ctx.beginPath(); ctx.arc(0, 0, v.r, 0, Math.PI*2); ctx.fill();
          ctx.restore();
      });
      ctx.restore();

      // Atmospheric Rising Particles (Marine Snow)
      ctx.save();
      for (let i = 0; i < 20; i++) {
          const px = (i * 211 + Date.now() * 0.015) % (canvas.width + 400) - 200;
          const py = (canvas.height - (i * 123 + Date.now() * 0.04) % canvas.height);
          const size = 0.5 + (i % 3) * 0.5;
          ctx.fillStyle = `rgba(255, 255, 255, ${0.1 + Math.sin(i + Date.now()*0.001) * 0.08})`;
          ctx.beginPath();
          ctx.arc(px + Math.sin(Date.now() * 0.001 + i) * 50, py, size, 0, Math.PI * 2);
          ctx.fill();
      }
      ctx.restore();

      // Bubbles with Depth
      ctx.save();
      for(let i=0; i<12; i++) {
          const bx = (i * 456 + Date.now() * 0.025) % canvas.width;
          const by = canvas.height - (Date.now() * 0.1 + i * 250) % canvas.height;
          const bRadius = 2 + (i % 6);
          const bWobble = Math.sin(Date.now()*0.003 + i) * 20;
          
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.1 + (i % 3) * 0.1})`;
          ctx.lineWidth = 1;
          ctx.beginPath(); 
          ctx.arc(bx + bWobble, by, bRadius, 0, Math.PI*2); 
          ctx.stroke();
          
          // Bubble highlight
          ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
          ctx.beginPath();
          ctx.arc(bx + bWobble - bRadius*0.3, by - bRadius*0.3, bRadius*0.2, 0, Math.PI*2);
          ctx.fill();
      }
      ctx.restore();

      // Particles
      e.particles.forEach(p => {

          ctx.fillStyle = `rgba(255,255,255,${p.life})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI*2); ctx.fill();
      });

      // --- Boat (Hyper-Detailed) ---
      const boatBaseY = 130 + bobbing;
      const dt = 16.67;
      const velX = (e.boatX - (e.lastBoatX || e.boatX)) / dt;
      e.lastBoatX = e.boatX;
      const tilt = Math.max(-0.12, Math.min(0.12, velX * 0.4));
      const boatRotation = (Math.sin(Date.now() * 0.001) * 0.03) + tilt;
      
      ctx.save();
      ctx.translate(boatX, boatBaseY);
      ctx.rotate(boatRotation);

      // Hull Shadow on water surface
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath(); ctx.ellipse(0, 45, 140, 20, 0, 0, Math.PI * 2); ctx.fill();

      // Main Hull (Rounded chunky style like the image)
      const hullGrad = ctx.createLinearGradient(-130, 0, 160, 0);
      hullGrad.addColorStop(0, '#3f1a01'); 
      hullGrad.addColorStop(0.3, '#78350f'); 
      hullGrad.addColorStop(0.7, '#78350f');
      hullGrad.addColorStop(1, '#3f1a01'); 
      
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      // More rounded bottom
      ctx.moveTo(-130, -5);
      ctx.bezierCurveTo(-130, 85, 160, 85, 160, -5);
      ctx.lineTo(140, -65);
      ctx.lineTo(-110, -65);
      ctx.closePath();
      ctx.fill();
      
      // Plank Detail (Strong horizontal lines)
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 1.5;
      for(let i = -45; i < 60; i += 16) {
        ctx.beginPath();
        ctx.moveTo(-125, i);
        ctx.quadraticCurveTo(0, i + 35, 150, i);
        ctx.stroke();
      }

      // Lifebuoy hanging (Right side like image)
      ctx.save();
      ctx.translate(100, 15);
      ctx.scale(0.8, 0.8);
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#dc2626'; // Red
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#f8fafc'; // White segments
      ctx.setLineDash([10, 15]);
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Anchor hanging (Left side like image)
      ctx.save();
      ctx.translate(-95, 20);
      ctx.rotate(0.1);
      
      // Hanging wire
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(0, -35); ctx.stroke();

      const anchorColor = '#64748b';
      ctx.strokeStyle = anchorColor;
      ctx.fillStyle = anchorColor;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Ring
      ctx.beginPath(); ctx.arc(0, -35, 6, 0, Math.PI * 2); ctx.stroke();
      
      // Shank (Stem)
      ctx.beginPath(); ctx.moveTo(0, -35); ctx.lineTo(0, 15); ctx.stroke();
      
      // Stock (Crossbar)
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-20, -28); ctx.lineTo(20, -28); ctx.stroke();
      
      // Flukes (Curved Bottom)
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(0, 5, 22, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      
      // Tips
      ctx.beginPath();
      ctx.moveTo(-20, 15); ctx.lineTo(-28, 5); ctx.lineTo(-14, 10); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(20, 15); ctx.lineTo(28, 5); ctx.lineTo(14, 10); ctx.fill();
      
      ctx.restore();

      // Cabin (Detailed structure with two windows)
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath(); ctx.roundRect(-65, -125, 110, 65, 14); ctx.fill();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4; ctx.stroke();
      
      // Windows
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.roundRect(-55, -115, 38, 40, 8); ctx.fill();
      ctx.beginPath(); ctx.roundRect(-5, -115, 38, 40, 8); ctx.fill();
      
      // Window glaze
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath(); ctx.moveTo(-50, -110); ctx.lineTo(-20, -110); ctx.lineTo(-50, -80); ctx.closePath(); ctx.fill();

      // Pipe/Chimney on the side
      ctx.fillStyle = '#4b5563';
      ctx.fillRect(45, -125, 22, 60);
      ctx.fillStyle = '#f59e0b'; // Gold top
      ctx.fillRect(45, -125, 22, 10);

      // Moving Winch
      ctx.save();
      ctx.translate(e.winchX - e.boatX, 0); 

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-15, -70, 30, 35); 
      ctx.save();
      ctx.translate(0, -60);
      if (e.hookState !== 'swinging') ctx.rotate(Date.now() * 0.03 * (e.hookState === 'pulling' ? -1 : 1));
      const reelGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
      reelGrad.addColorStop(0, '#94a3b8'); reelGrad.addColorStop(1, '#475569');
      ctx.fillStyle = reelGrad;
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.restore();

      ctx.restore();

    // --- Hook & Line (Simple Style) ---
    const startX = e.winchX; const startY = boatBaseY - 60; 
    const hookX = startX + Math.cos(e.hookAngle) * e.hookLength;
    const hookY = startY + Math.sin(e.hookAngle) * e.hookLength;
      
    // The Line
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3; 
    ctx.beginPath(); ctx.moveTo(startX, startY); ctx.lineTo(hookX, hookY); ctx.stroke();

    // The Hook
    ctx.save();
    ctx.translate(hookX, hookY);
    ctx.rotate(e.hookAngle);
    
    ctx.strokeStyle = '#cbd5e1'; 
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // Simple hook shape
    ctx.arc(0, 0, 15, -Math.PI / 2, Math.PI / 2, false);
    ctx.stroke();
    
    // Barbed point
    ctx.beginPath();
    ctx.moveTo(0, 15);
    ctx.lineTo(8, 7);
    ctx.stroke();

    ctx.restore();

      // --- Items (Enhanced Rendering) ---
      e.items.forEach(item => {
        let ix = item.x; let iy = item.y;
        if (item.isCaught && e.caughtItem?.id === item.id) { ix = hookX; iy = hookY + 28; }
        
        ctx.save();
        ctx.translate(ix, iy);
        if (!item.isCaught) ctx.rotate((item.rotation || 0) + Math.sin(Date.now() * 0.002 + ix) * 0.12);
        
        ctx.shadowBlur = 18; ctx.shadowColor = 'rgba(0,0,0,0.6)';

        if (item.type === 'animal') {
            // Highly Detailed Fish (Anglerfish Style for Golden)
            const isGolden = item.label === 'Golden Fish';
            const tDir = (item.velocityX || 0) >= 0 ? -1 : 1;
            
            ctx.save();
            if (isGolden) {
              ctx.shadowColor = '#fbbf24';
              ctx.shadowBlur = 25;
            }

            const bodyColor = isGolden ? '#fbbf24' : item.color;
            const fishGrad = ctx.createRadialGradient(0, 0, 5, 0, 0, item.radius);
            fishGrad.addColorStop(0, bodyColor);
            fishGrad.addColorStop(0.7, bodyColor);
            fishGrad.addColorStop(1, 'rgba(0,0,0,0.4)');
            
            ctx.scale(-tDir, 1);

            if (isGolden) {
                // Anglerfish Lure (Bio-light)
                ctx.save();
                ctx.strokeStyle = '#475569';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(10, -10);
                ctx.quadraticCurveTo(25, -45, 50, -25);
                ctx.stroke();
                
                // The glowing bulb
                ctx.shadowBlur = 30;
                ctx.shadowColor = '#fef08a';
                ctx.fillStyle = '#fef08a';
                const pulse = Math.sin(Date.now() * 0.005) * 4;
                ctx.beginPath(); ctx.arc(50, -25, 7 + pulse, 0, Math.PI*2); ctx.fill();
                ctx.restore();

                // Scary Teeth
                ctx.fillStyle = '#fff';
                for(let t=0; t<4; t++) {
                    ctx.beginPath();
                    ctx.moveTo(item.radius * 0.8, 2 + t*3);
                    ctx.lineTo(item.radius * 0.95, 4 + t*3);
                    ctx.lineTo(item.radius * 0.8, 6 + t*3);
                    ctx.fill();
                }
            }

            // Back fin (Anal fin)
            ctx.fillStyle = bodyColor;
            ctx.globalAlpha = 0.5;
            ctx.beginPath();
            ctx.moveTo(4, item.radius * 0.4);
            ctx.lineTo(15, item.radius * 0.8);
            ctx.lineTo(25, item.radius * 0.3);
            ctx.fill();

            // Dorsal Fin (Top)
            ctx.beginPath();
            ctx.moveTo(-15, -item.radius * 0.4);
            ctx.quadraticCurveTo(5, -item.radius - 15, 25, -item.radius * 0.3);
            ctx.fill();
            
            // Fin rays
            ctx.globalAlpha = 0.2;
            ctx.strokeStyle = '#000';
            for(let fr=0; fr<5; fr++) {
                ctx.beginPath(); ctx.moveTo(-10 + fr*8, -item.radius * 0.4); ctx.lineTo(-10 + fr*8, -item.radius - 8); ctx.stroke();
            }

            // Pectoral Fin (Side)
            ctx.globalAlpha = 0.6;
            ctx.beginPath();
            ctx.ellipse(8, 8, 10, 15, Math.PI/3, 0, Math.PI*2);
            ctx.fill();
            ctx.globalAlpha = 1;

            // Main Body (More fish-like tapered shape)
            ctx.fillStyle = fishGrad;
            ctx.beginPath(); 
            ctx.moveTo(item.radius, 0);
            ctx.quadraticCurveTo(0, -item.radius * 0.8, -item.radius, -item.radius * 0.2);
            ctx.lineTo(-item.radius, item.radius * 0.2);
            ctx.quadraticCurveTo(0, item.radius * 0.8, item.radius, 0);
            ctx.closePath();
            ctx.fill();

            // Glowing Eye (Angler style)
            ctx.fillStyle = isGolden ? '#fef08a' : '#fff';
            if(isGolden) ctx.shadowBlur = 10;
            ctx.beginPath(); ctx.arc(item.radius * 0.6, -8, 5, 0, Math.PI*2); ctx.fill();
            ctx.fillStyle = '#000';
            ctx.beginPath(); ctx.arc(item.radius * 0.6 + 1, -8, 2.5, 0, Math.PI*2); ctx.fill();
            ctx.shadowBlur = 0;

            // Muzzle/Lips
            ctx.fillStyle = bodyColor;
            ctx.beginPath();
            ctx.ellipse(item.radius * 0.85, 2, 6, 4, 0, 0, Math.PI*2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(0,0,0,0.2)';
            ctx.beginPath(); ctx.moveTo(item.radius * 0.7, 2); ctx.lineTo(item.radius * 0.95, 2); ctx.stroke();

            // Scales shimmer (Dynamic)
            const shimmer = Math.sin(Date.now() * 0.005 + ix * 0.1) * 0.1;
            ctx.strokeStyle = `rgba(255,255,255,${0.15 + shimmer})`;
            ctx.lineWidth = 1;
            for(let sx=-item.radius+5; sx<item.radius-5; sx+=10) {
                for(let sy=-12; sy<12; sy+=8) {
                    ctx.beginPath(); ctx.arc(sx, sy, 6, -Math.PI/3, Math.PI/3); ctx.stroke();
                }
            }

            // Tail
            ctx.fillStyle = bodyColor;
            ctx.beginPath(); 
            ctx.moveTo(-item.radius + 5, 0); 
            const tailSwing = Math.sin(Date.now() * 0.015 + ix) * 18;
            ctx.quadraticCurveTo(-item.radius * 1.8, -25 + tailSwing, -item.radius * 2.3, -22 + tailSwing);
            ctx.lineTo(-item.radius * 2.3, 22 - tailSwing); 
            ctx.quadraticCurveTo(-item.radius * 1.8, 25 - tailSwing, -item.radius + 5, 0);
            ctx.fill();

            // Lateral Line (Natural detail)
            ctx.strokeStyle = 'rgba(0,0,0,0.1)';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(-item.radius * 0.4, 4); ctx.quadraticCurveTo(0, 6, item.radius * 0.7, 4); ctx.stroke();

            // Eye (Realistic)
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(item.radius * 0.55, -10, 8, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(item.radius * 0.62, -10, 4.5, 0, Math.PI * 2); ctx.fill();
            const eyeShine = Math.sin(Date.now() * 0.002) > 0.8 ? 2 : 2.5;
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(item.radius * 0.66, -12, eyeShine, 0, Math.PI * 2); ctx.fill();

            // Gills 
            ctx.strokeStyle = 'rgba(0,0,0,0.25)';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(item.radius * 0.3, 0, 18, -Math.PI/3, Math.PI/3); ctx.stroke();

            ctx.restore();
        } else if (item.type === 'oil') {
            // Industrial Rusted Barrel
            const bGrad = ctx.createLinearGradient(-25, -30, 25, 30);
            bGrad.addColorStop(0, '#4b5563'); 
            bGrad.addColorStop(0.4, '#1f2937');
            bGrad.addColorStop(1, '#0f172a');
            
            ctx.fillStyle = bGrad;
            ctx.beginPath(); ctx.roundRect(-24, -34, 48, 68, 6); ctx.fill();

            // Barrel Ridges
            ctx.strokeStyle = 'rgba(0,0,0,0.4)';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(-24, -15); ctx.lineTo(24, -15); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-24, 15); ctx.lineTo(24, 15); ctx.stroke();
            
            // Rust Texture
            for(let i=0; i<12; i++) {
                const rx = Math.sin(i * 123) * 20;
                const ry = Math.cos(i * 456) * 30;
                const rs = 4 + Math.random() * 6;
                ctx.fillStyle = `rgba(154, 52, 18, ${0.3 + Math.random()*0.4})`;
                ctx.beginPath(); ctx.arc(rx, ry, rs, 0, Math.PI*2); ctx.fill();
            }

            // Toxic Warning Sign
            ctx.save();
            ctx.translate(0, 0);
            ctx.fillStyle = '#eab308';
            ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(14, 10); ctx.lineTo(-14, 10); ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'black';
            ctx.font = 'bold 10px Inter';
            ctx.textAlign = 'center';
            ctx.fillText('!', 0, 7);
            ctx.restore();

            // Top Lid details
            ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(-10, -28, 4, 0, Math.PI*2); ctx.stroke();
        } else {
            if (item.label === 'Bottle') {
                // Hyper-Realistic Plastic Bottle
                ctx.save();
                ctx.globalAlpha = 0.55;
                const botGrad = ctx.createLinearGradient(-15, -30, 15, 30);
                botGrad.addColorStop(0, '#bae6fd');
                botGrad.addColorStop(1, '#0ea5e9');
                ctx.fillStyle = botGrad;
                
                // Bottle Shape with crinkles
                ctx.beginPath();
                ctx.moveTo(-10, -38); ctx.lineTo(10, -38); // Cap 
                ctx.lineTo(12, -28); ctx.lineTo(16, -20);
                // Crinkled body
                ctx.lineTo(18, -5); ctx.lineTo(14, 0); ctx.lineTo(18, 5); 
                ctx.lineTo(16, 25); ctx.quadraticCurveTo(16, 35, 0, 35); ctx.quadraticCurveTo(-16, 35, -16, 25);
                ctx.lineTo(-18, 5); ctx.lineTo(-14, 0); ctx.lineTo(-18, -5);
                ctx.lineTo(-16, -20); ctx.lineTo(-12, -28); ctx.closePath();
                ctx.fill();
                
                // Highlights
                ctx.globalAlpha = 0.8;
                ctx.strokeStyle = 'white'; ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.moveTo(-12, -15); ctx.lineTo(-12, 10); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(8, 5); ctx.arc(8, 5, 2, 0, Math.PI*2); ctx.stroke();
                
                // Liquid level (Moving with item)
                ctx.globalAlpha = 0.4;
                ctx.fillStyle = '#14b8a6';
                const liquidWobble = Math.sin(Date.now() * 0.003) * 3;
                ctx.beginPath(); ctx.roundRect(-16, 5 + liquidWobble, 32, 25 - liquidWobble, {bottomLeft: 10, bottomRight: 10}); ctx.fill();
                
                // Cap
                ctx.globalAlpha = 1;
                ctx.fillStyle = '#ef4444'; ctx.fillRect(-11, -43, 22, 10);
                
                // Label
                ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fillRect(-16, -6, 32, 12);
                ctx.fillStyle = '#0284c7'; ctx.font = 'bold 6px Inter'; ctx.textAlign = 'center'; ctx.fillText('AQUA', 0, 3);
                ctx.restore();
            } else if (item.label === 'Tire') {
                // Realistic Rubber Tire
                const tireGrad = ctx.createRadialGradient(0, 0, 20, 0, 0, 35);
                tireGrad.addColorStop(0, '#020617');
                tireGrad.addColorStop(1, '#1e293b');
                ctx.fillStyle = tireGrad;
                ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
                
                // Radial lines (treads)
                ctx.strokeStyle = '#475569'; ctx.lineWidth = 5;
                for(let i=0; i<24; i++) {
                    const angle = (i / 24) * Math.PI * 2;
                    ctx.beginPath();
                    ctx.moveTo(Math.cos(angle) * 28, Math.sin(angle) * 28);
                    ctx.lineTo(Math.cos(angle) * 35, Math.sin(angle) * 35);
                    ctx.stroke();
                }
                
                // Center hole shadow
                ctx.fillStyle = '#000';
                ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
                
                // Dirt/Algae spots
                for(let i=0; i<8; i++) {
                    ctx.fillStyle = i % 2 === 0 ? 'rgba(67, 20, 7, 0.5)' : 'rgba(22, 101, 52, 0.4)';
                    ctx.beginPath(); ctx.arc(Math.sin(i*77)*22, Math.cos(i*88)*22, 5 + Math.random()*4, 0, Math.PI*2); ctx.fill();
                }
            } else if (item.label === 'Boot') {
                // Worn-out Aged Boot
                ctx.fillStyle = '#271204';
                ctx.beginPath();
                ctx.moveTo(-28, -35); ctx.lineTo(8, -35); ctx.lineTo(8, 8); 
                ctx.quadraticCurveTo(12, 15, 38, 25); ctx.lineTo(34, 38); ctx.lineTo(-28, 38);
                ctx.closePath(); ctx.fill();
                
                // Texture/Creases
                ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.moveTo(-20, -20); ctx.lineTo(5, -15); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(5, 10); ctx.lineTo(25, 20); ctx.stroke();

                // Laces
                ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2;
                for(let i=0; i<4; i++) {
                    ctx.beginPath(); ctx.moveTo(-5, -30 + i*8); ctx.lineTo(5, -30 + i*8 + 3); ctx.stroke();
                }
                
                // Sole
                ctx.fillStyle = '#000';
                ctx.fillRect(-28, 34, 66, 10);
            } else {
                // Plastic Bag Effect for Generic
                ctx.save();
                ctx.globalAlpha = 0.4;
                ctx.fillStyle = '#f8fafc';
                ctx.beginPath();
                const bagWarp = Math.sin(Date.now() * 0.005 + ix) * 10;
                ctx.moveTo(-20 + bagWarp, -25);
                ctx.quadraticCurveTo(0, -35, 20 - bagWarp, -25);
                ctx.lineTo(25, 20);
                ctx.quadraticCurveTo(0, 35, -25, 20);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,0.8)';
                ctx.setLineDash([5, 5]);
                ctx.stroke();
                ctx.restore();
            }
        }
        ctx.restore();
      });


      animationId = requestAnimationFrame(render);
    };

    const render = () => {
      update();
      draw();
    };

    render();

    return () => cancelAnimationFrame(animationId);
  }, [difficulty, config, cleanliness, onUpdateScore, onUpdateCleanliness, onTimeTick, onGameOver]);

  const handleInteraction = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    if (engineRef.current.hookState === 'swinging') {
      engineRef.current.hookState = 'dropping';
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    engineRef.current.targetWinchX = e.clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    engineRef.current.targetWinchX = e.touches[0].clientX;
  };

  const handleToolClick = (toolId: string) => {
    const now = Date.now();
    if (cooldowns[toolId as keyof typeof cooldowns] > now) return; // On cooldown

    const e = engineRef.current;
    
    // 5 seconds active duration, 15 seconds cooldown
    const activeDuration = 5000;
    const cooldownDuration = 15000;

    if (toolId === 'anchor') {
      e.anchorActiveUntil = now + activeDuration;
      setCooldowns(prev => ({ ...prev, anchor: now + cooldownDuration }));
    } else if (toolId === 'magnet') {
      e.magnetActiveUntil = now + activeDuration;
      setCooldowns(prev => ({ ...prev, magnet: now + cooldownDuration }));
    } else if (toolId === 'hammer') {
      e.hammerActiveUntil = now + activeDuration;
      setCooldowns(prev => ({ ...prev, hammer: now + cooldownDuration }));
    } else if (toolId === 'net') {
      // Instantly catch 3 random trash
      let caught = 0;
      for (const item of e.items) {
        if (!item.isCaught && item.type === 'trash') {
          item.isCaught = true;
          onUpdateScore(item.points);
          e.score += item.points;
          onUpdateCleanliness(5);
          caught++;
          if (caught >= 3) break;
        }
      }
      e.items = e.items.filter(i => !i.isCaught);
      setCooldowns(prev => ({ ...prev, net: now + cooldownDuration }));
    } else if (toolId === 'injector') {
      onUpdateCleanliness(20);
      setCooldowns(prev => ({ ...prev, injector: now + cooldownDuration }));
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-slate-950 font-sans cursor-crosshair">
      <canvas
        ref={canvasRef}
        onMouseDown={handleInteraction}
        onTouchStart={handleInteraction}
        onMouseMove={handleMouseMove}
        onTouchMove={handleTouchMove}
        className="w-full h-full block"
      />
      
      {/* Top Left: Score & Level (Capsule Style) */}
      <div className="absolute top-2 left-2 flex flex-col gap-1 pointer-events-none scale-[0.65] origin-top-left">
        <div className="bg-[#0f172a]/60 backdrop-blur-sm px-6 py-2 rounded-[1.5rem] border-[3px] border-slate-700 shadow-lg flex flex-col items-center">
            <div className="text-slate-400 text-[9px] font-black tracking-[0.2em] uppercase mb-0.5">Score</div>
            <div className="text-2xl font-black text-white italic tracking-tighter">{score.toLocaleString()}</div>
        </div>
        <div className="bg-blue-600 px-4 py-1.5 rounded-full border-2 border-blue-400 w-fit self-center">
            <div className="text-white text-[9px] font-black tracking-widest uppercase text-center min-w-[70px]">Level {difficulty.toUpperCase()}</div>
        </div>
      </div>

      {/* Top Middle: Cleanliness Meter (Long Tube Style) */}
      <div className="absolute top-2 left-1/2 -translate-x-1/2 w-[300px] pointer-events-none scale-75 origin-top">
          <div className="bg-[#0f172a]/60 backdrop-blur-sm p-3 rounded-[2rem] border-[3px] border-slate-700 shadow-lg">
              <div className="flex justify-between items-center mb-1.5 px-2">
                  <span className="text-[9px] font-black text-red-500 uppercase tracking-widest italic">Polluted</span>
                  <div className="bg-slate-900/40 px-2 py-0.5 rounded-full border border-slate-700 font-black text-white text-[8px] whitespace-nowrap uppercase">
                    Purity: {Math.round(cleanliness)}%
                  </div>
                  <span className="text-[9px] font-black text-green-400 uppercase tracking-widest italic">Pristine</span>
              </div>
              <div className="h-4 w-full bg-slate-950 rounded-full p-0.5 overflow-hidden relative border border-slate-800">
                  <div 
                    className="h-full rounded-full transition-all duration-1000 bg-gradient-to-r from-red-500 via-yellow-400 to-green-500"
                    style={{ width: `${cleanliness}%` }}
                  />
                  <div 
                    className="absolute top-0 bottom-0 w-1 bg-white shadow-[0_0_5px_white] transition-all duration-1000 rounded-full"
                    style={{ left: `${cleanliness}%`, transform: 'translateX(-50%)' }}
                  />
              </div>
          </div>
      </div>

      {/* Top Right: Time & Upgrades (Detailed Panel) */}
      <div className="absolute top-2 right-2 flex flex-col gap-1 items-end pointer-events-none scale-[0.65] origin-top-right">
        {/* Timer */}
        <div className="bg-[#0f172a]/60 backdrop-blur-sm px-6 py-2 rounded-[1.5rem] border-[3px] border-slate-700 shadow-lg flex flex-col items-center">
            <div className="text-slate-400 text-[9px] font-black tracking-[0.2em] uppercase mb-0.5">Time Remaining</div>
            <div className={`text-2xl font-black italic tracking-tighter ${timer < 10 ? 'text-red-500 animate-pulse' : 'text-white'}`}>
                00:{timer.toString().padStart(2, '0')}
            </div>
        </div>

        {/* Upgrades Panel (Collapsed slightly) */}
        <div className="bg-[#0f172a]/60 backdrop-blur-sm p-4 rounded-[1.5rem] border-[3px] border-slate-700 w-56 shadow-lg">
            <div className="flex justify-between items-end mb-2 border-b border-slate-800 pb-1">
                <span className="text-[10px] font-black text-white uppercase italic tracking-tighter">Upgrades</span>
            </div>
            <div className="space-y-2">
                <div className="flex flex-col gap-1">
                    <div className="flex justify-between items-center text-[8px] font-black uppercase text-slate-500">
                        <span>Claw Power</span>
                        <span className="text-white">MAX</span>
                    </div>
                </div>
                <div className="flex flex-col gap-1">
                    <div className="flex justify-between items-center text-[8px] font-black uppercase text-slate-500">
                        <span>Range</span>
                        <span className="text-white">Lvl 4</span>
                    </div>
                </div>
            </div>
        </div>
      </div>

      {/* Bottom Center: Advanced Toolbar */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-[#0f172a]/90 backdrop-blur-xl p-3 rounded-[2.5rem] border-[4px] border-slate-700 shadow-2xl scale-90 origin-bottom">
          {[
            { id: 'anchor', icon: <Anchor />, label: 'Anchor' },
            { id: 'magnet', icon: <Magnet />, label: 'Magnet' },
            { id: 'hammer', icon: <Hammer />, label: 'Hammer' },
            { id: 'net', icon: <Crosshair />, label: 'Net' },
            { id: 'injector', icon: <Zap />, label: 'Injector' }
          ].map(tool => {
            const now = Date.now();
            const isOnCooldown = cooldowns[tool.id as keyof typeof cooldowns] > now;
            const cooldownPercent = isOnCooldown ? Math.max(0, (cooldowns[tool.id as keyof typeof cooldowns] - now) / 15000) * 100 : 0;
            const e = engineRef.current;
            const isActive = (tool.id === 'anchor' && e.anchorActiveUntil > now) ||
                             (tool.id === 'magnet' && e.magnetActiveUntil > now) ||
                             (tool.id === 'hammer' && e.hammerActiveUntil > now);

            return (
              <button 
                  key={tool.id} 
                  onClick={() => handleToolClick(tool.id)}
                  className={`relative group/btn w-16 h-16 rounded-[1.5rem] flex flex-col items-center justify-center transition-all duration-300 overflow-hidden
                      ${isActive 
                          ? 'bg-blue-600 border-[4px] border-blue-400 text-white translate-y-[-8px] shadow-lg shadow-blue-500/30' 
                          : isOnCooldown
                              ? 'bg-slate-900 border-[4px] border-slate-800 text-slate-700 cursor-not-allowed'
                              : 'bg-slate-800 border-[4px] border-slate-700 hover:bg-slate-700 text-slate-400 hover:text-white hover:border-slate-500'
                      }`}
              >
                  {isOnCooldown && (
                      <div className="absolute bottom-0 left-0 w-full bg-slate-950/50" style={{ height: `${cooldownPercent}%` }} />
                  )}
                  <div className="relative z-10 flex flex-col items-center">
                    {tool.icon}
                    <span className="text-[8px] font-black uppercase mt-1 tracking-wider opacity-70 group-hover/btn:opacity-100">{tool.label}</span>
                  </div>
                  {isActive && (
                      <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-2 h-2 bg-blue-400 rounded-full animate-ping" />
                  )}
              </button>
            )
          })}
      </div>

      {/* Animal Rescue Modal Overlay */}
      {rescueEvent && (
        <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex flex-col items-center justify-center p-4">
          <div className="bg-slate-900 border-[4px] border-slate-700 rounded-[2rem] p-8 max-w-md w-full text-center shadow-[0_0_50px_rgba(0,0,0,0.5)] relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-b from-blue-500/10 to-transparent pointer-events-none" />
            <div className="absolute -top-20 -left-20 w-40 h-40 bg-blue-500/20 blur-[50px] rounded-full pointer-events-none" />
            <div className="absolute -bottom-20 -right-20 w-40 h-40 bg-purple-500/20 blur-[50px] rounded-full pointer-events-none" />

            <h2 className="text-4xl font-black text-white italic tracking-tighter mb-2 relative z-10 drop-shadow-md">
              ANIMAL <span className="text-red-400">TRAPPED!</span>
            </h2>
            <p className="text-slate-400 mb-6 font-medium relative z-10">
              A {rescueEvent.label} is caught in debris! Click rapidly to break it free!
            </p>
            
            <div className="relative w-32 h-32 mx-auto mb-6 group select-none relative z-10">
               {/* Animal */}
               <div className="absolute inset-0 flex items-center justify-center text-7xl drop-shadow-[0_0_15px_rgba(255,255,255,0.3)] animate-pulse">
                 {rescueEvent.label === 'Turtle' ? '🐢' : '🐟'}
               </div>
               {/* Debris overlay */}
               <div className="absolute inset-0 flex items-center justify-center text-6xl opacity-80" style={{ transform: `scale(${1 - rescueClicks * 0.05})` }}>
                 🕸️
               </div>
            </div>

            <div className="h-6 w-full bg-slate-950 rounded-full p-1 mb-6 border-2 border-slate-800 relative z-10 shadow-inner">
              <div 
                className="h-full rounded-full transition-all duration-150 bg-gradient-to-r from-red-500 via-yellow-500 to-green-500" 
                style={{ width: `${(rescueClicks / 10) * 100}%` }} 
              />
            </div>

            <button 
              onClick={(e) => {
                e.stopPropagation();
                const newClicks = rescueClicks + 1;
                setRescueClicks(newClicks);
                if (newClicks >= 10) {
                   onUpdateScore(100);
                   onUpdateCleanliness(15);
                   setRescueEvent(null);
                   engineRef.current.rescueEventActive = false;
                   engineRef.current.items = engineRef.current.items.filter(i => i.id !== rescueEvent.id);
                   engineRef.current.caughtItem = null;
                   engineRef.current.hookState = 'pulling'; // Continue pulling an empty hook
                }
              }}
              className="w-full py-5 bg-gradient-to-b from-blue-500 to-blue-700 hover:from-blue-400 hover:to-blue-600 active:from-blue-700 active:to-blue-900 text-white rounded-2xl font-black text-2xl italic tracking-tighter border-b-8 border-blue-900 active:border-b-0 active:translate-y-2 transition-all relative z-10 shadow-lg"
            >
              FREE IT!
            </button>
            <p className="text-slate-500 text-xs font-bold uppercase mt-4 tracking-widest relative z-10">
              Or lose 100 points if you fail!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default OceanGame;
