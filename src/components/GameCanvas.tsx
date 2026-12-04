import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flag,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
  ArrowLeft,
  ChevronRight,
} from 'lucide-react';
import { synthEngine } from '../audio/synthEngine';
import { drawLevelObject, drawVehicleIcon, TILE } from '../engine/renderer';
import {
  CheckpointSnapshot,
  LevelDefinition,
  LevelObject,
  PlayerCustomization,
  VehicleMode,
} from '../types/game';

interface GameCanvasProps {
  level: LevelDefinition;
  customization: PlayerCustomization;
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onNextLevel?: () => void;
  onProgressUpdate: (
    levelId: string,
    percent: number,
    isPractice: boolean,
    completed: boolean,
    collectedCoins: string[],
    incrementAttempt: boolean
  ) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

interface TrailPoint {
  x: number;
  y: number;
  alpha: number;
}

const DT = 1 / 60;
const BASE_VX = 360;
const CUBE_GRAVITY = 2650;
const CUBE_JUMP_VEL = 760;
const PAD_YELLOW_VEL = 1020;
const PAD_PINK_VEL = 820;
const SHIP_THRUST = 1480;
const SHIP_GRAVITY = 1260;
const CEILING_Y = 400; // 10 tiles above ground

export const GameCanvas: React.FC<GameCanvasProps> = ({
  level,
  customization,
  muted,
  onToggleMute,
  onExit,
  onNextLevel,
  onProgressUpdate,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [paused, setPaused] = useState(false);
  const [practiceMode, setPracticeMode] = useState(false);
  const [checkpointCount, setCheckpointCount] = useState(0);
  const [attemptNum, setAttemptNum] = useState(1);
  const [percentDisplay, setPercentDisplay] = useState(0);
  const [completedState, setCompletedState] = useState<{
    done: boolean;
    coins: number;
    attempts: number;
  } | null>(null);

  const pausedRef = useRef(false);
  const practiceRef = useRef(false);
  const completedRef = useRef(false);

  // Mutable simulation state inside ref for zero-overhead 60fps loop
  const simRef = useRef({
    px: 0,
    py: 0,
    vy: 0,
    rotation: 0,
    mode: 'cube' as VehicleMode,
    gravityDir: 1 as 1 | -1,
    speedMultiplier: 1,
    isGrounded: true,
    isHolding: false,
    jumpJustPressed: false,
    jumpBufferFrames: 0,
    dead: false,
    deathTimer: 0,
    shakeFrames: 0,
    attempt: 1,
    bestRunPercent: 0,
    collectedCoins: new Set<string>(),
    triggeredOrbs: new Set<string>(),
    triggeredPortals: new Set<string>(),
    checkpoints: [] as CheckpointSnapshot[],
    particles: [] as Particle[],
    trail: [] as TrailPoint[],
    wavePoints: [] as { x: number; y: number }[],
    timeSec: 0,
    lastAutoCheckpointX: 0,
  });

  const endX = level.lengthTiles * TILE;

  const spawnBurst = useCallback(
    (wx: number, wy: number, color: string, count: number, speedScale = 1) => {
      const sim = simRef.current;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (90 + Math.random() * 260) * speedScale;
        sim.particles.push({
          x: wx,
          y: wy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 4 + Math.random() * 6,
          color,
          alpha: 1,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.3,
        });
      }
    },
    []
  );

  const resetRun = useCallback(
    (fromCheckpoint: boolean, incrementAttempt: boolean) => {
      const sim = simRef.current;
      sim.dead = false;
      sim.deathTimer = 0;
      sim.shakeFrames = 0;
      sim.jumpJustPressed = false;
      sim.jumpBufferFrames = 0;
      sim.particles = [];
      sim.trail = [];
      sim.wavePoints = [];
      sim.triggeredPortals.clear();

      if (incrementAttempt) {
        sim.attempt += 1;
        setAttemptNum(sim.attempt);
      }

      if (fromCheckpoint && practiceRef.current && sim.checkpoints.length > 0) {
        const cp = sim.checkpoints[sim.checkpoints.length - 1];
        sim.px = cp.x;
        sim.py = cp.y;
        sim.vy = cp.vy;
        sim.rotation = cp.rotation;
        sim.mode = cp.mode;
        sim.gravityDir = cp.gravityDir;
        sim.speedMultiplier = cp.speedMultiplier;
        sim.collectedCoins = new Set(cp.collectedCoins);
        sim.triggeredOrbs = new Set(cp.triggeredOrbs);
        sim.isGrounded = cp.y === 0;
        sim.lastAutoCheckpointX = cp.x;
        if (cp.mode === 'wave') {
          sim.wavePoints = [{ x: cp.x, y: cp.y + 20 }];
        }
      } else {
        sim.px = 0;
        sim.py = 0;
        sim.vy = 0;
        sim.rotation = 0;
        sim.mode = 'cube';
        sim.gravityDir = 1;
        sim.speedMultiplier = 1;
        sim.isGrounded = true;
        sim.collectedCoins.clear();
        sim.triggeredOrbs.clear();
        sim.checkpoints = [];
        sim.lastAutoCheckpointX = 0;
        setCheckpointCount(0);
      }

      const startSec = sim.px / BASE_VX;
      synthEngine.startMusic(level.bpm, level.synthKey, startSec);
    },
    [level.bpm, level.synthKey]
  );

  const dropCheckpoint = useCallback(() => {
    const sim = simRef.current;
    if (!practiceRef.current || sim.dead || completedRef.current) return;
    sim.checkpoints.push({
      x: sim.px,
      y: sim.py,
      vy: sim.vy,
      rotation: sim.rotation,
      mode: sim.mode,
      gravityDir: sim.gravityDir,
      speedMultiplier: sim.speedMultiplier,
      collectedCoins: Array.from(sim.collectedCoins),
      triggeredOrbs: Array.from(sim.triggeredOrbs),
    });
    sim.lastAutoCheckpointX = sim.px;
    setCheckpointCount(sim.checkpoints.length);
    synthEngine.playCheckpoint();
    spawnBurst(sim.px, sim.py + 20, '#10B981', 12, 0.7);
  }, [spawnBurst]);

  const removeLastCheckpoint = useCallback(() => {
    const sim = simRef.current;
    if (sim.checkpoints.length === 0) return;
    sim.checkpoints.pop();
    setCheckpointCount(sim.checkpoints.length);
  }, []);

  const togglePractice = useCallback(() => {
    const next = !practiceRef.current;
    practiceRef.current = next;
    setPracticeMode(next);
    if (!next) {
      simRef.current.checkpoints = [];
      setCheckpointCount(0);
    }
  }, []);

  const togglePause = useCallback(() => {
    if (completedRef.current) return;
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    if (next) {
      synthEngine.stopMusic();
    } else {
      synthEngine.startMusic(level.bpm, level.synthKey, simRef.current.px / BASE_VX);
    }
  }, [level.bpm, level.synthKey]);

  const handleRestartFull = useCallback(() => {
    completedRef.current = false;
    pausedRef.current = false;
    setPaused(false);
    setCompletedState(null);
    simRef.current.checkpoints = [];
    setCheckpointCount(0);
    onProgressUpdate(level.id, 0, practiceRef.current, false, [], true);
    resetRun(false, true);
  }, [level.id, onProgressUpdate, resetRun]);

  // Initialize run & audio on mount
  useEffect(() => {
    completedRef.current = false;
    pausedRef.current = false;
    practiceRef.current = false;
    onProgressUpdate(level.id, 0, false, false, [], true);
    synthEngine.unlock();
    synthEngine.startMusic(level.bpm, level.synthKey, 0);

    return () => {
      synthEngine.stopMusic();
    };
  }, [level.id, level.bpm, level.synthKey, onProgressUpdate]);

  // Unified Keyboard Input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        synthEngine.unlock();
        if (!pausedRef.current && !completedRef.current) {
          simRef.current.isHolding = true;
          simRef.current.jumpJustPressed = true;
          simRef.current.jumpBufferFrames = 7;
        }
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        togglePause();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        handleRestartFull();
      } else if (e.code === 'KeyZ') {
        dropCheckpoint();
      } else if (e.code === 'KeyX') {
        removeLastCheckpoint();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        simRef.current.isHolding = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [dropCheckpoint, handleRestartFull, removeLastCheckpoint, togglePause]);

  // Main 60Hz Fixed-Timestep Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;

    const resize = () => {
      const parent = containerRef.current;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const crashPlayer = () => {
      const sim = simRef.current;
      if (sim.dead) return;
      sim.dead = true;
      sim.deathTimer = 0.62;
      sim.shakeFrames = 10;
      synthEngine.stopMusic();
      synthEngine.playCrash();
      spawnBurst(sim.px, sim.py + 20, customization.primaryColor, 18, 1.3);
      spawnBurst(sim.px, sim.py + 20, '#F43F5E', 10, 1.1);

      const pct = Math.min(99, Math.floor((sim.px / endX) * 100));
      onProgressUpdate(
        level.id,
        pct,
        practiceRef.current,
        false,
        Array.from(sim.collectedCoins),
        false
      );
    };

    const stepPhysics = () => {
      const sim = simRef.current;
      sim.timeSec += DT;

      // Update particles
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const p = sim.particles[i];
        p.life += DT;
        p.x += p.vx * DT;
        p.y += p.vy * DT;
        p.vy -= 620 * DT;
        p.alpha = Math.max(0, 1 - p.life / p.maxLife);
        if (p.life >= p.maxLife) {
          sim.particles.splice(i, 1);
        }
      }

      if (sim.shakeFrames > 0) sim.shakeFrames -= 1;

      if (sim.dead) {
        sim.deathTimer -= DT;
        if (sim.deathTimer <= 0) {
          onProgressUpdate(level.id, 0, practiceRef.current, false, [], true);
          resetRun(practiceRef.current && sim.checkpoints.length > 0, true);
        }
        return;
      }

      if (pausedRef.current || completedRef.current) return;

      const vx = BASE_VX * sim.speedMultiplier;
      const prevPy = sim.py;
      sim.px += vx * DT;

      // Auto checkpoint in practice mode every ~18 tiles when grounded or safe
      if (practiceRef.current && sim.px - sim.lastAutoCheckpointX > TILE * 22 && sim.isGrounded) {
        sim.checkpoints.push({
          x: sim.px,
          y: sim.py,
          vy: sim.vy,
          rotation: sim.rotation,
          mode: sim.mode,
          gravityDir: sim.gravityDir,
          speedMultiplier: sim.speedMultiplier,
          collectedCoins: Array.from(sim.collectedCoins),
          triggeredOrbs: Array.from(sim.triggeredOrbs),
        });
        sim.lastAutoCheckpointX = sim.px;
        setCheckpointCount(sim.checkpoints.length);
      }

      // Vehicle Physics
      if (sim.mode === 'cube') {
        // Jump execution (ground + input buffer or hold auto-jump)
        if (sim.isGrounded && (sim.isHolding || sim.jumpBufferFrames > 0)) {
          sim.vy = CUBE_JUMP_VEL * sim.gravityDir;
          sim.isGrounded = false;
          sim.jumpBufferFrames = 0;
          synthEngine.playJump();
        }

        sim.vy -= CUBE_GRAVITY * sim.gravityDir * DT;
        sim.py += sim.vy * DT;

        // Rotation while airborne, snap to 90deg when grounded
        if (!sim.isGrounded) {
          sim.rotation += 6.2 * sim.gravityDir * DT;
        } else {
          const snap = Math.round(sim.rotation / (Math.PI / 2)) * (Math.PI / 2);
          sim.rotation += (snap - sim.rotation) * 0.35;
        }
      } else if (sim.mode === 'ship') {
        const accel = sim.isHolding
          ? SHIP_THRUST * sim.gravityDir
          : -SHIP_GRAVITY * sim.gravityDir;
        sim.vy += accel * DT;
        sim.vy = Math.max(-460, Math.min(460, sim.vy));
        sim.py += sim.vy * DT;
        sim.rotation = (-sim.vy / 460) * 0.48;
      } else if (sim.mode === 'wave') {
        const waveVy = sim.isHolding ? vx * 0.92 * sim.gravityDir : -vx * 0.92 * sim.gravityDir;
        sim.vy = waveVy;
        sim.py += sim.vy * DT;
        sim.rotation = sim.isHolding ? -0.72 * sim.gravityDir : 0.72 * sim.gravityDir;
        sim.wavePoints.push({ x: sim.px, y: sim.py + 20 });
        if (sim.wavePoints.length > 90) sim.wavePoints.shift();
      }

      // Ground & Ceiling Boundaries
      sim.isGrounded = false;
      if (sim.py <= 0) {
        sim.py = 0;
        if (sim.gravityDir === 1) {
          sim.vy = 0;
          sim.isGrounded = true;
        } else if (sim.mode === 'cube') {
          // Gravity flipped cube hitting bottom floor crashes unless there's a block, wait: floor is safe boundary in Ship/Wave, in flipped cube hitting floor crashes!
          crashPlayer();
          return;
        } else {
          sim.vy = Math.max(0, sim.vy);
        }
      }
      if (sim.py >= CEILING_Y - 40) {
        sim.py = CEILING_Y - 40;
        if (sim.gravityDir === -1) {
          sim.vy = 0;
          sim.isGrounded = true;
        } else {
          sim.vy = Math.min(0, sim.vy);
        }
      }

      // Trail emission
      if (sim.mode !== 'wave' && Math.floor(sim.timeSec * 60) % 2 === 0) {
        sim.trail.push({ x: sim.px - 10, y: sim.py + 20, alpha: 0.75 });
        if (sim.trail.length > 26) sim.trail.shift();
      }
      for (let i = sim.trail.length - 1; i >= 0; i--) {
        sim.trail[i].alpha -= 0.032;
        if (sim.trail[i].alpha <= 0) sim.trail.splice(i, 1);
      }

      // Check nearby objects
      const minGx = Math.floor((sim.px - 80) / TILE);
      const maxGx = Math.ceil((sim.px + 80) / TILE);

      const pLeft = sim.px - 15;
      const pRight = sim.px + 15;
      const pBottom = sim.py;
      const pTop = sim.py + 40;

      for (let i = 0; i < level.objects.length; i++) {
        const obj: LevelObject = level.objects[i];
        if (obj.gx < minGx) continue;
        if (obj.gx > maxGx) break;

        const bx = obj.gx * TILE;
        const by = obj.gy * TILE;

        switch (obj.type) {
          case 'block':
          case 'slab': {
            const topEdge = by + TILE;
            const bottomEdge = obj.type === 'slab' ? by + TILE * 0.5 : by;

            if (pRight > bx + 2 && pLeft < bx + TILE - 2) {
              if (sim.mode === 'wave') {
                if (pTop - 10 > bottomEdge && pBottom + 10 < topEdge) {
                  crashPlayer();
                  return;
                }
              } else {
                // Landing on top surface
                if (
                  sim.gravityDir === 1 &&
                  sim.vy <= 0 &&
                  prevPy >= topEdge - 10 &&
                  pBottom <= topEdge + 2 &&
                  pBottom >= bottomEdge + 4
                ) {
                  sim.py = topEdge;
                  sim.vy = 0;
                  sim.isGrounded = true;
                } else if (
                  sim.gravityDir === -1 &&
                  sim.vy >= 0 &&
                  prevPy + 40 <= bottomEdge + 10 &&
                  pTop >= bottomEdge - 2 &&
                  pTop <= topEdge - 4
                ) {
                  sim.py = bottomEdge - 40;
                  sim.vy = 0;
                  sim.isGrounded = true;
                } else if (sim.mode === 'ship') {
                  // Ship gently slides on top/bottom surfaces, crashes only on side impact
                  if (prevPy >= topEdge - 10 && pBottom <= topEdge) {
                    sim.py = topEdge;
                    sim.vy = Math.max(0, sim.vy);
                  } else if (prevPy + 40 <= bottomEdge + 10 && pTop >= bottomEdge) {
                    sim.py = bottomEdge - 40;
                    sim.vy = Math.min(0, sim.vy);
                  } else if (pTop - 6 > bottomEdge && pBottom + 6 < topEdge) {
                    crashPlayer();
                    return;
                  }
                } else if (pTop - 7 > bottomEdge && pBottom + 7 < topEdge) {
                  crashPlayer();
                  return;
                }
              }
            }
            break;
          }

          case 'spike': {
            const sLeft = bx + 13;
            const sRight = bx + 27;
            const sBottom = by + 2;
            const sTop = by + 26;
            if (pRight > sLeft && pLeft < sRight && pTop - 4 > sBottom && pBottom + 4 < sTop) {
              crashPlayer();
              return;
            }
            break;
          }

          case 'spike_down': {
            const sLeft = bx + 13;
            const sRight = bx + 27;
            const sBottom = by + 14;
            const sTop = by + 38;
            if (pRight > sLeft && pLeft < sRight && pTop - 4 > sBottom && pBottom + 4 < sTop) {
              crashPlayer();
              return;
            }
            break;
          }

          case 'saw': {
            const dx = sim.px - (bx + 20);
            const dy = sim.py + 20 - (by + 20);
            if (dx * dx + dy * dy < 27 * 27) {
              crashPlayer();
              return;
            }
            break;
          }

          case 'pad_yellow':
          case 'pad_pink': {
            if (pRight > bx + 4 && pLeft < bx + 36 && pTop > by && pBottom < by + 18) {
              const vel = obj.type === 'pad_yellow' ? PAD_YELLOW_VEL : PAD_PINK_VEL;
              sim.vy = vel * sim.gravityDir;
              sim.isGrounded = false;
              synthEngine.playPad();
              spawnBurst(
                bx + 20,
                by + 10,
                obj.type === 'pad_yellow' ? '#F59E0B' : '#EC4899',
                8,
                0.7
              );
            }
            break;
          }

          case 'orb_yellow':
          case 'orb_cyan': {
            if (!sim.triggeredOrbs.has(obj.id)) {
              const dx = sim.px - (bx + 20);
              const dy = sim.py + 20 - (by + 20);
              if (dx * dx + dy * dy < 36 * 36) {
                if (sim.jumpJustPressed || sim.jumpBufferFrames > 0) {
                  sim.triggeredOrbs.add(obj.id);
                  sim.jumpBufferFrames = 0;
                  if (obj.type === 'orb_yellow') {
                    sim.vy = CUBE_JUMP_VEL * sim.gravityDir;
                  } else {
                    sim.gravityDir = sim.gravityDir === 1 ? -1 : 1;
                    sim.vy = 420 * sim.gravityDir;
                  }
                  sim.isGrounded = false;
                  synthEngine.playOrb();
                  spawnBurst(
                    bx + 20,
                    by + 20,
                    obj.type === 'orb_yellow' ? '#F59E0B' : '#22D3EE',
                    10,
                    0.8
                  );
                }
              }
            }
            break;
          }

          case 'coin': {
            if (!sim.collectedCoins.has(obj.id)) {
              const dx = sim.px - (bx + 20);
              const dy = sim.py + 20 - (by + 20);
              if (dx * dx + dy * dy < 32 * 32) {
                sim.collectedCoins.add(obj.id);
                synthEngine.playCoin();
                spawnBurst(bx + 20, by + 20, '#F59E0B', 14, 0.9);
              }
            }
            break;
          }

          case 'portal_cube':
          case 'portal_ship':
          case 'portal_wave':
          case 'portal_gravity_flip':
          case 'portal_gravity_normal':
          case 'portal_speed_1x':
          case 'portal_speed_15x':
          case 'portal_speed_2x': {
            if (
              !sim.triggeredPortals.has(obj.id) &&
              pRight > bx + 6 &&
              pLeft < bx + 34 &&
              pTop > by - 20 &&
              pBottom < by + 60
            ) {
              sim.triggeredPortals.add(obj.id);
              synthEngine.playPortal();
              spawnBurst(bx + 20, by + 20, '#38BDF8', 12, 0.85);
              if (obj.type === 'portal_cube') sim.mode = 'cube';
              if (obj.type === 'portal_ship') sim.mode = 'ship';
              if (obj.type === 'portal_wave') {
                sim.mode = 'wave';
                sim.wavePoints = [{ x: sim.px, y: sim.py + 20 }];
              }
              if (obj.type === 'portal_gravity_flip') sim.gravityDir = -1;
              if (obj.type === 'portal_gravity_normal') sim.gravityDir = 1;
              if (obj.type === 'portal_speed_1x') sim.speedMultiplier = 1;
              if (obj.type === 'portal_speed_15x') sim.speedMultiplier = 1.35;
              if (obj.type === 'portal_speed_2x') sim.speedMultiplier = 1.65;
            }
            break;
          }
        }
      }

      // Consume frame input edge
      sim.jumpJustPressed = false;
      if (sim.jumpBufferFrames > 0) sim.jumpBufferFrames -= 1;

      // Update live percentage
      const pct = Math.min(100, Math.floor((sim.px / endX) * 100));
      if (pct !== sim.bestRunPercent) {
        sim.bestRunPercent = pct;
        setPercentDisplay(pct);
      }

      // Check Level Complete!
      if (sim.px >= endX) {
        completedRef.current = true;
        synthEngine.stopMusic();
        synthEngine.playComplete();
        const coins = Array.from(sim.collectedCoins);
        onProgressUpdate(level.id, 100, practiceRef.current, !practiceRef.current, coins, false);
        setCompletedState({
          done: true,
          coins: coins.length,
          attempts: sim.attempt,
        });
      }
    };

    const renderScene = () => {
      const sim = simRef.current;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) return;

      const theme = level.theme;
      const beatPulse = synthEngine.getBeatPulse();

      // Dynamic camera scale so mobile & desktop see consistent vertical arena (~560px world height)
      const scale = Math.max(0.65, Math.min(1.25, h / 560));
      const worldViewW = w / scale;
      const worldViewH = h / scale;
      const groundYWorld = worldViewH * 0.2; // Ground sits 20% up from bottom
      const camX = sim.px - worldViewW * 0.26;

      ctx.save();
      ctx.scale(scale, scale);

      // Screen shake on crash
      if (sim.shakeFrames > 0) {
        const mag = sim.shakeFrames * 0.85;
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      // Background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, worldViewH);
      bgGrad.addColorStop(0, theme.bgTop);
      bgGrad.addColorStop(1, theme.bgBottom);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, worldViewW, worldViewH);

      // Subtle beat-reactive radial glow
      if (beatPulse > 0.02) {
        ctx.fillStyle = theme.accent;
        ctx.globalAlpha = beatPulse * 0.06;
        ctx.fillRect(0, 0, worldViewW, worldViewH);
        ctx.globalAlpha = 1;
      }

      // Parallax Grid
      const gridStep = TILE * 2;
      const parallaxX = (camX * 0.35) % gridStep;
      ctx.strokeStyle = theme.gridColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = -parallaxX; gx < worldViewW; gx += gridStep) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, worldViewH - groundYWorld);
      }
      for (let gy = worldViewH - groundYWorld; gy > 0; gy -= gridStep) {
        ctx.moveTo(0, gy);
        ctx.lineTo(worldViewW, gy);
      }
      ctx.stroke();

      const groundScreenY = worldViewH - groundYWorld;

      // Ceiling line when in Ship/Wave/Flipped
      const ceilingScreenY = groundScreenY - CEILING_Y;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, ceilingScreenY);
      ctx.lineTo(worldViewW, ceilingScreenY);
      ctx.stroke();

      // Finish line gate
      const finishScreenX = endX - camX;
      if (finishScreenX > -40 && finishScreenX < worldViewW + 60) {
        ctx.fillStyle = theme.accent;
        ctx.globalAlpha = 0.22;
        ctx.fillRect(finishScreenX, ceilingScreenY, 24, CEILING_Y);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(finishScreenX, ceilingScreenY);
        ctx.lineTo(finishScreenX, groundScreenY);
        ctx.stroke();
      }

      // Practice checkpoint diamonds
      if (practiceRef.current) {
        sim.checkpoints.forEach((cp) => {
          const csx = cp.x - camX;
          if (csx < -30 || csx > worldViewW + 30) return;
          const csy = groundScreenY - (cp.y + 20);
          ctx.save();
          ctx.translate(csx, csy);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#10B981';
          ctx.strokeStyle = '#ECFDF5';
          ctx.lineWidth = 2;
          ctx.fillRect(-7, -7, 14, 14);
          ctx.strokeRect(-7, -7, 14, 14);
          ctx.restore();
        });
      }

      // Level Objects in viewport
      const startTile = Math.floor(camX / TILE) - 2;
      const endTile = Math.ceil((camX + worldViewW) / TILE) + 2;
      for (let i = 0; i < level.objects.length; i++) {
        const obj = level.objects[i];
        if (obj.gx < startTile) continue;
        if (obj.gx > endTile) break;
        const sx = obj.gx * TILE - camX;
        const syTop = groundScreenY - (obj.gy + 1) * TILE;
        drawLevelObject(
          ctx,
          obj,
          sx,
          syTop,
          theme,
          sim.timeSec,
          sim.collectedCoins.has(obj.id)
        );
      }

      // Wave Ribbon Trail
      if (sim.mode === 'wave' && sim.wavePoints.length > 1) {
        ctx.strokeStyle = customization.primaryColor;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        sim.wavePoints.forEach((pt, idx) => {
          const sx = pt.x - camX;
          const sy = groundScreenY - pt.y;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();
      }

      // Cube/Ship Trail
      if (sim.mode !== 'wave') {
        sim.trail.forEach((tp) => {
          const sx = tp.x - camX;
          const sy = groundScreenY - tp.y;
          ctx.fillStyle = customization.primaryColor;
          ctx.globalAlpha = tp.alpha * 0.45;
          if (customization.trailStyle === 'dots') {
            ctx.beginPath();
            ctx.arc(sx, sy, 5, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(sx - 6, sy - 6, 12, 12);
          }
        });
        ctx.globalAlpha = 1;
      }

      // Player Icon
      if (!sim.dead) {
        const playerScreenX = sim.px - camX;
        const playerScreenY = groundScreenY - (sim.py + 20);
        drawVehicleIcon(
          ctx,
          sim.mode,
          playerScreenX,
          playerScreenY,
          TILE,
          sim.rotation,
          sim.gravityDir,
          customization
        );
      }

      // Shatter & Orb Particles
      sim.particles.forEach((p) => {
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - camX - p.size / 2, groundScreenY - p.y - p.size / 2, p.size, p.size);
      });
      ctx.globalAlpha = 1;

      // Ground Block & Scrolling Floor Tiles
      ctx.fillStyle = theme.groundFill;
      ctx.fillRect(0, groundScreenY, worldViewW, groundYWorld + 10);

      const floorStep = TILE * 2;
      const floorOffset = camX % floorStep;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.08)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let fx = -floorOffset; fx < worldViewW; fx += floorStep) {
        ctx.moveTo(fx, groundScreenY);
        ctx.lineTo(fx, worldViewH);
      }
      ctx.stroke();

      // Glowing Ground Line
      ctx.strokeStyle = theme.groundLine;
      ctx.lineWidth = 3 + beatPulse * 1.5;
      ctx.beginPath();
      ctx.moveTo(0, groundScreenY);
      ctx.lineTo(worldViewW, groundScreenY);
      ctx.stroke();

      // Attempt label on ground at start
      if (camX < 400) {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.55)';
        ctx.font = '700 18px Outfit, sans-serif';
        ctx.fillText(`ATTEMPT ${sim.attempt}`, 120 - camX, groundScreenY - 84);
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const frameDelta = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      accumulator += frameDelta;

      while (accumulator >= DT) {
        stepPhysics();
        accumulator -= DT;
      }

      renderScene();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [
    customization,
    endX,
    level,
    onProgressUpdate,
    resetRun,
    spawnBurst,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    synthEngine.unlock();
    if (!pausedRef.current && !completedRef.current) {
      simRef.current.isHolding = true;
      simRef.current.jumpJustPressed = true;
      simRef.current.jumpBufferFrames = 7;
    }
  };

  const handlePointerUp = () => {
    simRef.current.isHolding = false;
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className="relative w-full h-full overflow-hidden touch-none-canvas bg-[#0B1120]"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Compact Top Play HUD (<= 12% viewport height) */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-20 flex items-center justify-between gap-3 px-4 py-3">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={togglePause}
            aria-label="Pause game"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-900/80 border border-slate-700/70 text-slate-100 hover:bg-slate-800 active:scale-95 transition"
          >
            <Pause className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-900/80 border border-slate-700/70 text-slate-100 hover:bg-slate-800 active:scale-95 transition"
          >
            {muted ? <VolumeX className="w-5 h-5 text-rose-400" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>

        {/* Center Progress Bar */}
        <div className="flex-1 max-w-md flex items-center gap-3 px-3 py-2 rounded-xl bg-slate-900/75 border border-slate-700/60 backdrop-blur-sm">
          <div className="flex-1 h-2.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full transition-all duration-75"
              style={{
                width: `${percentDisplay}%`,
                backgroundColor: practiceMode ? '#10B981' : level.theme.accent,
              }}
            />
          </div>
          <span className="font-mono-num text-xs font-bold text-slate-100 w-10 text-right">
            {percentDisplay}%
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={togglePractice}
            className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition ${
              practiceMode
                ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300'
                : 'bg-slate-900/80 border-slate-700/70 text-slate-300 hover:text-white'
            }`}
          >
            <Flag className="w-4 h-4" />
            <span className="hidden sm:inline">Practice</span>
          </button>
        </div>
      </div>

      {/* Practice Mode Bottom-Left Thumb Controls */}
      {practiceMode && !paused && !completedState && (
        <div className="absolute bottom-5 left-4 z-20 flex items-center gap-2 pb-safe">
          <button
            type="button"
            onClick={dropCheckpoint}
            className="min-h-[48px] px-4 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs flex items-center gap-2 shadow-lg active:scale-95 transition whitespace-nowrap"
          >
            <Flag className="w-4 h-4" />
            Checkpoint ({checkpointCount})
          </button>
          {checkpointCount > 0 && (
            <button
              type="button"
              onClick={removeLastCheckpoint}
              aria-label="Remove last checkpoint"
              className="min-h-[48px] min-w-[48px] rounded-xl bg-slate-900/85 border border-slate-700 text-slate-200 flex items-center justify-center active:scale-95 transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Subtle Bottom-Right Tap Hint on Attempt 1 */}
      {!paused && !completedState && attemptNum === 1 && percentDisplay < 6 && (
        <div className="pointer-events-none absolute bottom-5 right-5 z-10 text-xs font-medium text-slate-300/80 bg-slate-900/65 border border-slate-700/50 px-3 py-1.5 rounded-lg">
          Tap anywhere or press Space to jump
        </div>
      )}

      {/* Pause Overlay */}
      {paused && !completedState && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#151E32] border border-slate-700/70 p-6 shadow-2xl">
            <h2 className="text-2xl font-bold text-white text-center">{level.name}</h2>
            <p className="mt-1 text-xs text-slate-400 text-center font-mono-num">
              Attempt {attemptNum} · {percentDisplay}% · {practiceMode ? 'Practice' : 'Normal'}
            </p>

            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={togglePause}
                className="min-h-[48px] w-full rounded-xl bg-sky-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 hover:bg-sky-300 active:scale-[0.98] transition"
              >
                <Play className="w-4 h-4 fill-current" />
                Resume
              </button>
              <button
                type="button"
                onClick={handleRestartFull}
                className="min-h-[48px] w-full rounded-xl bg-slate-800 border border-slate-700 text-slate-100 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-slate-700 active:scale-[0.98] transition"
              >
                <RotateCcw className="w-4 h-4" />
                Restart Level
              </button>
              <button
                type="button"
                onClick={togglePractice}
                className="min-h-[48px] w-full rounded-xl bg-slate-800 border border-slate-700 text-slate-100 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-slate-700 active:scale-[0.98] transition"
              >
                <Flag className="w-4 h-4 text-emerald-400" />
                {practiceMode ? 'Switch to Normal Mode' : 'Switch to Practice Mode'}
              </button>
              <button
                type="button"
                onClick={onExit}
                className="min-h-[48px] w-full rounded-xl border border-slate-700/80 text-slate-300 font-medium text-sm flex items-center justify-center gap-2 hover:bg-slate-800/70 transition"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Level Complete Modal */}
      {completedState && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#151E32] border border-slate-700/80 p-6 shadow-2xl text-center">
            <p className="text-xs font-semibold text-emerald-400 tracking-wide">
              {practiceMode ? 'Practice Run Cleared' : 'Level Complete'}
            </p>
            <h2 className="mt-1 text-3xl font-extrabold text-white">{level.name}</h2>

            <div className="mt-5 grid grid-cols-3 gap-3 border-y border-slate-800 py-4">
              <div>
                <div className="text-xs text-slate-400">Progress</div>
                <div className="mt-0.5 text-xl font-bold font-mono-num text-emerald-400">100%</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Attempts</div>
                <div className="mt-0.5 text-xl font-bold font-mono-num text-white">
                  {completedState.attempts}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Star Coins</div>
                <div className="mt-0.5 text-xl font-bold font-mono-num text-amber-400">
                  {completedState.coins} / 3
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleRestartFull}
                className="min-h-[48px] flex-1 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-slate-700 transition whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              {onNextLevel ? (
                <button
                  type="button"
                  onClick={onNextLevel}
                  className="min-h-[48px] flex-1 rounded-xl bg-sky-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 hover:bg-sky-300 transition whitespace-nowrap"
                >
                  Next Level
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onExit}
                  className="min-h-[48px] flex-1 rounded-xl bg-sky-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 hover:bg-sky-300 transition whitespace-nowrap"
                >
                  Level Select
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onExit}
              className="mt-3 min-h-[44px] w-full text-xs font-medium text-slate-400 hover:text-slate-200 transition"
            >
              Return to Main Menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
