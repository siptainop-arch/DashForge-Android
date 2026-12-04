import { LevelDefinition, LevelObject, ObjectType } from '../types/game';

class LevelBuilder {
  private objects: LevelObject[] = [];
  private seq = 0;

  add(type: ObjectType, gx: number, gy: number): this {
    this.objects.push({
      id: `obj_${this.seq++}_${type}_${gx}_${gy}`,
      type,
      gx,
      gy,
    });
    return this;
  }

  blocks(gxStart: number, count: number, gy: number): this {
    for (let i = 0; i < count; i++) {
      this.add('block', gxStart + i, gy);
    }
    return this;
  }

  column(gx: number, height: number, gyStart = 0): this {
    for (let i = 0; i < height; i++) {
      this.add('block', gx, gyStart + i);
    }
    return this;
  }

  spikes(gxStart: number, count: number, gy = 0): this {
    for (let i = 0; i < count; i++) {
      this.add('spike', gxStart + i, gy);
    }
    return this;
  }

  spikesDown(gxStart: number, count: number, gy: number): this {
    for (let i = 0; i < count; i++) {
      this.add('spike_down', gxStart + i, gy);
    }
    return this;
  }

  build(): LevelObject[] {
    return [...this.objects].sort((a, b) => a.gx - b.gx);
  }
}

function createStereoPulse(): LevelDefinition {
  const b = new LevelBuilder();

  // Warmup rhythmic single jumps
  b.add('spike', 16, 0);
  b.add('spike', 25, 0);
  b.spikes(34, 2, 0);

  // Ascending block staircase
  b.blocks(44, 3, 0);
  b.blocks(49, 3, 1);
  b.blocks(54, 4, 2);
  b.add('coin', 56, 3);
  b.add('spike', 55, 3);

  // Drop down & double spike
  b.spikes(64, 2, 0);

  // Yellow Pad launch over hazard pit
  b.add('pad_yellow', 73, 0);
  b.spikes(75, 4, 0);
  b.blocks(80, 5, 2);
  b.spikes(81, 1, 3);
  b.blocks(87, 4, 1);

  // Orb chain section
  b.spikes(94, 4, 0);
  b.add('orb_yellow', 95, 2);
  b.blocks(100, 4, 2);
  b.add('orb_yellow', 106, 3);
  b.spikes(105, 5, 0);
  b.blocks(111, 5, 0);

  // Ship portal flight!
  b.add('portal_ship', 120, 1);
  b.blocks(126, 4, 0);
  b.blocks(126, 4, 7);
  b.add('spike', 128, 1);

  b.blocks(136, 4, 2);
  b.blocks(136, 4, 8);
  b.add('coin', 138, 5);

  b.blocks(146, 5, 0);
  b.blocks(146, 5, 6);
  b.add('spike_down', 148, 5);

  b.blocks(156, 4, 3);
  b.blocks(156, 4, 9);

  // Return to Cube finale
  b.add('portal_cube', 166, 2);
  b.spikes(175, 2, 0);
  b.blocks(182, 3, 0);
  b.add('pad_yellow', 184, 1);
  b.spikes(186, 4, 0);
  b.blocks(191, 4, 3);
  b.add('coin', 193, 4);
  b.spikes(198, 2, 0);
  b.spikes(207, 2, 0);

  return {
    id: 'stereo-pulse',
    name: 'Stereo Pulse',
    subtitle: 'Clean rhythmic jumps and your first flight corridor',
    difficulty: 'Easy',
    stars: 2,
    bpm: 128,
    synthKey: 0,
    theme: {
      bgTop: '#0B1120',
      bgBottom: '#13203A',
      gridColor: 'rgba(56, 189, 248, 0.08)',
      groundFill: '#0F172A',
      groundLine: '#38BDF8',
      blockFill: '#1E293B',
      blockStroke: '#38BDF8',
      accent: '#38BDF8',
    },
    objects: b.build(),
    lengthTiles: 220,
  };
}

function createPolargeistVault(): LevelDefinition {
  const b = new LevelBuilder();

  // Opening stairs & pad rhythm
  b.add('spike', 14, 0);
  b.blocks(20, 2, 0);
  b.add('pad_pink', 21, 1);
  b.spikes(23, 3, 0);
  b.blocks(27, 4, 2);
  b.add('spike', 29, 3);
  b.blocks(33, 3, 1);
  b.add('orb_yellow', 38, 2);
  b.spikes(37, 4, 0);
  b.blocks(42, 4, 2);
  b.add('coin', 44, 3);

  // Gravity Flip Sequence
  b.spikes(50, 2, 0);
  b.add('portal_gravity_flip', 56, 2);
  b.blocks(58, 28, 9);
  b.add('spike_down', 64, 8);
  b.add('spike_down', 72, 8);
  b.spikesDown(79, 2, 8);
  b.add('portal_gravity_normal', 86, 6);

  // Landing pad after gravity restore
  b.blocks(88, 6, 0);
  b.spikes(96, 2, 0);
  b.add('pad_yellow', 102, 0);
  b.spikes(104, 4, 0);
  b.add('orb_yellow', 109, 4);
  b.blocks(113, 5, 3);
  b.add('coin', 115, 4);

  // Ship Sawblade Vault
  b.add('portal_ship', 124, 2);
  b.add('saw', 132, 3);
  b.add('saw', 140, 6);
  b.blocks(146, 5, 0);
  b.blocks(146, 5, 7);
  b.add('saw', 156, 4);
  b.add('saw', 164, 2);
  b.add('coin', 164, 6);
  b.blocks(170, 4, 1);
  b.blocks(170, 4, 8);

  // Final Cube Dash
  b.add('portal_cube', 180, 2);
  b.spikes(188, 2, 0);
  b.add('orb_yellow', 194, 2);
  b.spikes(193, 4, 0);
  b.blocks(198, 3, 1);
  b.add('pad_pink', 200, 2);
  b.spikes(202, 3, 0);
  b.spikes(211, 3, 0);

  return {
    id: 'polargeist-vault',
    name: 'Polargeist Vault',
    subtitle: 'Gravity inverters, pink pads, and sawblade ship tunnels',
    difficulty: 'Normal',
    stars: 4,
    bpm: 136,
    synthKey: 1,
    theme: {
      bgTop: '#0E1324',
      bgBottom: '#1B1B3A',
      gridColor: 'rgba(16, 185, 129, 0.08)',
      groundFill: '#111827',
      groundLine: '#10B981',
      blockFill: '#1E293B',
      blockStroke: '#10B981',
      accent: '#10B981',
    },
    objects: b.build(),
    lengthTiles: 226,
  };
}

function createBaseAftermath(): LevelDefinition {
  const b = new LevelBuilder();

  // Tight cube syncopation
  b.spikes(14, 2, 0);
  b.spikes(22, 3, 0);
  b.blocks(29, 3, 0);
  b.add('orb_yellow', 34, 2);
  b.spikes(33, 4, 0);
  b.blocks(38, 3, 2);
  b.add('orb_cyan', 43, 3);
  b.blocks(46, 12, 9);
  b.add('spike_down', 51, 8);
  b.add('coin', 54, 7);
  b.add('portal_gravity_normal', 58, 6);

  // Speed 1.5x + Wave Portal!
  b.blocks(60, 6, 0);
  b.add('portal_speed_15x', 65, 1);
  b.add('portal_wave', 68, 2);

  // Wave zig-zag pillars
  b.blocks(76, 3, 0);
  b.blocks(76, 3, 7);
  b.blocks(84, 3, 3);
  b.blocks(84, 3, 9);
  b.blocks(92, 3, 0);
  b.blocks(92, 3, 6);
  b.add('saw', 100, 5);
  b.blocks(106, 4, 0);
  b.blocks(106, 4, 7);
  b.add('coin', 108, 4);

  // Back to Cube + 1x speed
  b.add('portal_cube', 116, 2);
  b.add('portal_speed_1x', 119, 2);
  b.spikes(127, 2, 0);
  b.add('pad_yellow', 133, 0);
  b.spikes(135, 5, 0);
  b.blocks(141, 4, 3);
  b.add('orb_yellow', 147, 4);
  b.spikes(146, 6, 0);
  b.blocks(153, 5, 2);

  // Ship Finale at 1.5x
  b.add('portal_speed_15x', 162, 2);
  b.add('portal_ship', 165, 2);
  b.add('saw', 175, 3);
  b.add('saw', 183, 6);
  b.blocks(190, 4, 0);
  b.blocks(190, 4, 6);
  b.add('coin', 192, 3);
  b.add('saw', 200, 4);

  b.add('portal_cube', 210, 2);
  b.spikes(219, 3, 0);
  b.spikes(229, 3, 0);

  return {
    id: 'base-aftermath',
    name: 'Base Aftermath',
    subtitle: '45-degree Wave gauntlets, cyan gravity orbs, and 1.5x overdrive',
    difficulty: 'Hard',
    stars: 6,
    bpm: 144,
    synthKey: 2,
    theme: {
      bgTop: '#160F24',
      bgBottom: '#261433',
      gridColor: 'rgba(245, 158, 11, 0.08)',
      groundFill: '#181226',
      groundLine: '#F59E0B',
      blockFill: '#261D3A',
      blockStroke: '#F59E0B',
      accent: '#F59E0B',
    },
    objects: b.build(),
    lengthTiles: 244,
  };
}

function createNeonZenith(): LevelDefinition {
  const b = new LevelBuilder();

  // Fast 1.5x opening
  b.add('portal_speed_15x', 10, 1);
  b.spikes(18, 3, 0);
  b.add('orb_yellow', 25, 2);
  b.spikes(24, 4, 0);
  b.blocks(29, 3, 2);
  b.add('pad_yellow', 31, 3);
  b.spikes(33, 5, 0);
  b.blocks(39, 4, 4);
  b.add('coin', 41, 5);
  b.add('orb_cyan', 46, 4);
  b.blocks(49, 14, 9);
  b.spikesDown(54, 2, 8);
  b.add('portal_gravity_normal', 63, 6);

  // 2x Wave Rush!
  b.blocks(65, 5, 0);
  b.add('portal_speed_2x', 69, 1);
  b.add('portal_wave', 72, 2);
  b.blocks(82, 3, 0);
  b.blocks(82, 3, 7);
  b.blocks(92, 3, 3);
  b.blocks(92, 3, 9);
  b.add('saw', 102, 5);
  b.blocks(110, 4, 0);
  b.blocks(110, 4, 6);
  b.add('coin', 112, 3);
  b.add('saw', 120, 3);
  b.add('saw', 128, 7);

  // Ship Precision at 1.5x
  b.add('portal_speed_15x', 138, 3);
  b.add('portal_ship', 141, 3);
  b.add('saw', 150, 2);
  b.add('saw', 150, 8);
  b.blocks(158, 5, 0);
  b.blocks(158, 5, 6);
  b.add('spike', 160, 1);
  b.add('saw', 170, 5);
  b.blocks(178, 4, 3);
  b.blocks(178, 4, 9);
  b.add('coin', 180, 6);

  // Final Cube Gauntlet
  b.add('portal_cube', 190, 2);
  b.spikes(200, 3, 0);
  b.add('orb_yellow', 208, 2);
  b.spikes(207, 4, 0);
  b.blocks(213, 3, 2);
  b.add('pad_pink', 215, 3);
  b.spikes(217, 4, 0);
  b.blocks(223, 3, 2);
  b.spikes(232, 3, 0);
  b.spikes(243, 3, 0);

  return {
    id: 'neon-zenith',
    name: 'Neon Zenith',
    subtitle: '2x velocity Wave corridors and rapid vehicle portals',
    difficulty: 'Insane',
    stars: 8,
    bpm: 154,
    synthKey: 3,
    theme: {
      bgTop: '#160B18',
      bgBottom: '#2A1026',
      gridColor: 'rgba(244, 63, 94, 0.09)',
      groundFill: '#1A0F1F',
      groundLine: '#F43F5E',
      blockFill: '#2B162C',
      blockStroke: '#F43F5E',
      accent: '#F43F5E',
    },
    objects: b.build(),
    lengthTiles: 258,
  };
}

export const CAMPAIGN_LEVELS: LevelDefinition[] = [
  createStereoPulse(),
  createPolargeistVault(),
  createBaseAftermath(),
  createNeonZenith(),
];

export const CUBE_SKINS = [
  { id: 0, name: 'Classic Visor', unlockHint: 'Unlocked by default' },
  { id: 1, name: 'Prism Core', unlockHint: 'Complete Stereo Pulse' },
  { id: 2, name: 'Phantom Mask', unlockHint: 'Complete Polargeist Vault' },
  { id: 3, name: 'Zenith Cross', unlockHint: 'Collect 4 Star Coins' },
  { id: 4, name: 'Apex Reactor', unlockHint: 'Complete Base Aftermath' },
];

export const SHIP_SKINS = [
  { id: 0, name: 'Interceptor', unlockHint: 'Unlocked by default' },
  { id: 1, name: 'Delta Dart', unlockHint: 'Reach 50% on any level' },
  { id: 2, name: 'Twin Thruster', unlockHint: 'Complete 2 levels' },
  { id: 3, name: 'Solar Cruiser', unlockHint: 'Collect 6 Star Coins' },
];

export const COLOR_SWATCHES = [
  '#38BDF8', // Sky
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#F43F5E', // Crimson
  '#A855F7', // Violet
  '#EC4899', // Pink
  '#F8FAFC', // Ice White
  '#22D3EE', // Cyan
];
