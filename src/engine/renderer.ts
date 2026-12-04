import { LevelObject, LevelTheme, PlayerCustomization, VehicleMode } from '../types/game';

export const TILE = 40;

export function drawPlayerCube(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  rotationRad: number,
  customization: PlayerCustomization
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotationRad);

  const half = size / 2;
  const r = size * 0.12;
  const { primaryColor, secondaryColor, cubeSkin } = customization;

  // Outer body
  ctx.fillStyle = primaryColor;
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = Math.max(2, size * 0.06);
  roundRectPath(ctx, -half, -half, size, size, r);
  ctx.fill();
  ctx.stroke();

  // Inner cutout / skin pattern
  ctx.fillStyle = '#0B1120';
  if (cubeSkin === 0) {
    // Classic Visor
    roundRectPath(ctx, -half * 0.68, -half * 0.68, size * 0.68, size * 0.68, r * 0.6);
    ctx.fill();
    ctx.fillStyle = secondaryColor;
    ctx.fillRect(-half * 0.42, -half * 0.42, size * 0.16, size * 0.18);
    ctx.fillRect(half * 0.1, -half * 0.42, size * 0.16, size * 0.18);
    ctx.fillStyle = primaryColor;
    ctx.fillRect(-half * 0.42, half * 0.14, size * 0.42, size * 0.12);
  } else if (cubeSkin === 1) {
    // Prism Core
    ctx.beginPath();
    ctx.moveTo(0, -half * 0.65);
    ctx.lineTo(half * 0.65, 0);
    ctx.lineTo(0, half * 0.65);
    ctx.lineTo(-half * 0.65, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = secondaryColor;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (cubeSkin === 2) {
    // Phantom Mask
    ctx.fillRect(-half * 0.72, -half * 0.45, size * 0.72, size * 0.34);
    ctx.fillStyle = secondaryColor;
    ctx.fillRect(-half * 0.5, -half * 0.34, size * 0.18, size * 0.12);
    ctx.fillRect(half * 0.14, -half * 0.34, size * 0.18, size * 0.12);
    ctx.fillStyle = '#0B1120';
    ctx.fillRect(-half * 0.5, half * 0.25, size * 0.5, size * 0.12);
  } else if (cubeSkin === 3) {
    // Zenith Cross
    ctx.fillRect(-half * 0.22, -half * 0.72, size * 0.22, size * 0.72);
    ctx.fillRect(-half * 0.72, -half * 0.22, size * 0.72, size * 0.22);
    ctx.fillStyle = secondaryColor;
    ctx.fillRect(-half * 0.15, -half * 0.15, size * 0.15, size * 0.15);
  } else {
    // Apex Reactor
    roundRectPath(ctx, -half * 0.65, -half * 0.65, size * 0.65, size * 0.65, r);
    ctx.fill();
    ctx.strokeStyle = secondaryColor;
    ctx.lineWidth = Math.max(2, size * 0.07);
    ctx.strokeRect(-half * 0.36, -half * 0.36, size * 0.36, size * 0.36);
    ctx.fillStyle = secondaryColor;
    ctx.fillRect(-half * 0.14, -half * 0.14, size * 0.14, size * 0.14);
  }

  ctx.restore();
}

export function drawPlayerShip(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  rotationRad: number,
  gravityDir: 1 | -1,
  customization: PlayerCustomization
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotationRad);
  if (gravityDir === -1) {
    ctx.scale(1, -1);
  }

  const s = size * 0.52;
  const { primaryColor, secondaryColor, shipSkin } = customization;

  // Mini cube pilot inside cockpit
  drawPlayerCube(ctx, -s * 0.08, -s * 0.28, size * 0.44, 0, customization);

  // Ship hull
  ctx.fillStyle = primaryColor;
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (shipSkin === 1) {
    // Delta Dart
    ctx.moveTo(s * 1.15, s * 0.1);
    ctx.lineTo(-s * 0.9, s * 0.62);
    ctx.lineTo(-s * 0.62, 0);
    ctx.lineTo(-s * 0.95, -s * 0.15);
    ctx.closePath();
  } else if (shipSkin === 2) {
    // Twin Thruster
    ctx.moveTo(s * 1.05, s * 0.18);
    ctx.lineTo(s * 0.3, s * 0.65);
    ctx.lineTo(-s * 0.95, s * 0.65);
    ctx.lineTo(-s * 0.72, 0.05);
    ctx.lineTo(-s * 0.95, -s * 0.1);
    ctx.closePath();
  } else {
    // Interceptor / Solar Cruiser
    ctx.moveTo(s * 1.05, s * 0.12);
    ctx.quadraticCurveTo(s * 0.55, s * 0.68, -s * 0.88, s * 0.56);
    ctx.lineTo(-s * 1.0, s * 0.12);
    ctx.lineTo(-s * 0.68, -s * 0.08);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // Accent stripe
  ctx.fillStyle = secondaryColor;
  ctx.beginPath();
  ctx.arc(s * 0.18, s * 0.25, s * 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawPlayerWave(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  rotationRad: number,
  customization: PlayerCustomization
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotationRad);

  const s = size * 0.46;
  ctx.fillStyle = customization.primaryColor;
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(s * 1.15, 0);
  ctx.lineTo(-s * 0.85, -s * 0.75);
  ctx.lineTo(-s * 0.45, 0);
  ctx.lineTo(-s * 0.85, s * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = customization.secondaryColor;
  ctx.beginPath();
  ctx.moveTo(s * 0.45, 0);
  ctx.lineTo(-s * 0.25, -s * 0.28);
  ctx.lineTo(-s * 0.25, s * 0.28);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export function drawLevelObject(
  ctx: CanvasRenderingContext2D,
  obj: LevelObject,
  sx: number,
  syTop: number,
  theme: LevelTheme,
  timeSec: number,
  isCollectedCoin = false
): void {
  const s = TILE;

  switch (obj.type) {
    case 'block': {
      ctx.fillStyle = theme.blockFill;
      ctx.fillRect(sx, syTop, s, s);
      ctx.strokeStyle = theme.blockStroke;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, syTop + 1, s - 2, s - 2);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 7, syTop + 7, s - 14, s - 14);
      break;
    }

    case 'slab': {
      ctx.fillStyle = theme.blockFill;
      ctx.fillRect(sx, syTop, s, s * 0.5);
      ctx.strokeStyle = theme.blockStroke;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, syTop + 1, s - 2, s * 0.5 - 2);
      break;
    }

    case 'spike': {
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#F43F5E';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx + s * 0.5, syTop + 4);
      ctx.lineTo(sx + s - 3, syTop + s - 1);
      ctx.lineTo(sx + 3, syTop + s - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.beginPath();
      ctx.moveTo(sx + s * 0.5, syTop + 13);
      ctx.lineTo(sx + s - 10, syTop + s - 4);
      ctx.lineTo(sx + 10, syTop + s - 4);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'spike_down': {
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#F43F5E';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx + s * 0.5, syTop + s - 4);
      ctx.lineTo(sx + s - 3, syTop + 1);
      ctx.lineTo(sx + 3, syTop + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.beginPath();
      ctx.moveTo(sx + s * 0.5, syTop + s - 13);
      ctx.lineTo(sx + s - 10, syTop + 4);
      ctx.lineTo(sx + 10, syTop + 4);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'saw': {
      const cx = sx + s / 2;
      const cy = syTop + s / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(timeSec * 5.2);
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#F43F5E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const teeth = 8;
      for (let i = 0; i < teeth * 2; i++) {
        const ang = (i * Math.PI) / teeth;
        const rad = i % 2 === 0 ? 21 : 13;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'pad_yellow':
    case 'pad_pink': {
      const color = obj.type === 'pad_yellow' ? '#F59E0B' : '#EC4899';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx + s / 2, syTop + s, 16, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }

    case 'orb_yellow':
    case 'orb_cyan': {
      const color = obj.type === 'orb_yellow' ? '#F59E0B' : '#22D3EE';
      const cx = sx + s / 2;
      const cy = syTop + s / 2;
      const pulse = 1 + Math.sin(timeSec * 7) * 0.1;

      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 15 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'coin': {
      if (isCollectedCoin) return;
      const cx = sx + s / 2;
      const cy = syTop + s / 2 + Math.sin(timeSec * 4) * 3;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0B1120';
      ctx.font = 'bold 13px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', 0, 1);
      ctx.restore();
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
      const portalMap: Record<string, { color: string; label: string }> = {
        portal_cube: { color: '#10B981', label: 'CUBE' },
        portal_ship: { color: '#EC4899', label: 'SHIP' },
        portal_wave: { color: '#38BDF8', label: 'WAVE' },
        portal_gravity_flip: { color: '#F59E0B', label: 'FLIP' },
        portal_gravity_normal: { color: '#60A5FA', label: 'NORM' },
        portal_speed_1x: { color: '#38BDF8', label: '1x' },
        portal_speed_15x: { color: '#A855F7', label: '1.5x' },
        portal_speed_2x: { color: '#F43F5E', label: '2x' },
      };
      const meta = portalMap[obj.type];
      const cx = sx + s / 2;
      const cy = syTop + s / 2;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(11, 17, 32, 0.6)';
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 27, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = meta.color;
      ctx.font = '700 9px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(meta.label, 0, -40);
      ctx.restore();
      break;
    }
  }
}

export function drawVehicleIcon(
  ctx: CanvasRenderingContext2D,
  mode: VehicleMode,
  cx: number,
  cy: number,
  size: number,
  rotationRad: number,
  gravityDir: 1 | -1,
  customization: PlayerCustomization
): void {
  if (mode === 'cube') {
    drawPlayerCube(ctx, cx, cy, size, rotationRad, customization);
  } else if (mode === 'ship') {
    drawPlayerShip(ctx, cx, cy, size, rotationRad, gravityDir, customization);
  } else {
    drawPlayerWave(ctx, cx, cy, size, rotationRad, customization);
  }
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
