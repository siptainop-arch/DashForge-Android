import { LevelDefinition, LevelStats, PlayerCustomization, SaveData } from '../types/game';

const STORAGE_KEY = 'dashforge_save_v1';

export const DEFAULT_CUSTOMIZATION: PlayerCustomization = {
  cubeSkin: 0,
  shipSkin: 0,
  primaryColor: '#38BDF8',
  secondaryColor: '#F59E0B',
  trailStyle: 'solid',
};

export const DEFAULT_SAVE_DATA: SaveData = {
  progress: {},
  customization: DEFAULT_CUSTOMIZATION,
  customLevels: [],
  muted: false,
  volume: 0.65,
};

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE_DATA);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      progress: parsed.progress ?? {},
      customization: { ...DEFAULT_CUSTOMIZATION, ...(parsed.customization ?? {}) },
      customLevels: Array.isArray(parsed.customLevels) ? parsed.customLevels : [],
      muted: Boolean(parsed.muted),
      volume: typeof parsed.volume === 'number' ? parsed.volume : 0.65,
    };
  } catch {
    return structuredClone(DEFAULT_SAVE_DATA);
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getLevelStats(save: SaveData, levelId: string): LevelStats {
  return (
    save.progress[levelId] ?? {
      bestPercent: 0,
      practiceBestPercent: 0,
      attempts: 0,
      completed: false,
      coins: [],
    }
  );
}

export function encodeLevelCode(level: LevelDefinition): string {
  const payload = {
    v: 1,
    name: level.name,
    subtitle: level.subtitle,
    bpm: level.bpm,
    synthKey: level.synthKey,
    theme: level.theme,
    lengthTiles: level.lengthTiles,
    objects: level.objects.map((o) => [o.type, o.gx, o.gy]),
  };
  return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
}

export function decodeLevelCode(code: string): LevelDefinition | null {
  try {
    const json = decodeURIComponent(escape(atob(code.trim())));
    const parsed = JSON.parse(json) as {
      v: number;
      name: string;
      subtitle?: string;
      bpm?: number;
      synthKey?: number;
      theme?: LevelDefinition['theme'];
      lengthTiles?: number;
      objects: Array<[string, number, number]>;
    };
    if (!parsed || !Array.isArray(parsed.objects) || !parsed.name) return null;
    const objects = parsed.objects.map((item, idx) => ({
      id: `imp_${idx}_${item[1]}_${item[2]}`,
      type: item[0] as LevelDefinition['objects'][number]['type'],
      gx: Number(item[1]),
      gy: Number(item[2]),
    }));
    const maxGx = objects.reduce((acc, o) => Math.max(acc, o.gx), 60);
    return {
      id: `custom_${Date.now()}`,
      name: parsed.name.slice(0, 32),
      subtitle: (parsed.subtitle ?? 'Imported Community Level').slice(0, 48),
      difficulty: 'Custom',
      stars: 5,
      bpm: parsed.bpm ?? 132,
      synthKey: parsed.synthKey ?? 0,
      theme: parsed.theme ?? {
        bgTop: '#0B1120',
        bgBottom: '#131C31',
        gridColor: 'rgba(56, 189, 248, 0.08)',
        groundFill: '#0F172A',
        groundLine: '#38BDF8',
        blockFill: '#1E293B',
        blockStroke: '#38BDF8',
        accent: '#38BDF8',
      },
      objects,
      lengthTiles: Math.max(parsed.lengthTiles ?? 80, maxGx + 16),
      isCustom: true,
    };
  } catch {
    return null;
  }
}
