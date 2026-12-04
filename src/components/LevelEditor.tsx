import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eraser,
  Play,
  Save,
  Trash2,
} from 'lucide-react';
import { drawLevelObject, TILE } from '../engine/renderer';
import { LevelDefinition, LevelObject, ObjectType } from '../types/game';
import { decodeLevelCode, encodeLevelCode } from '../utils/storage';

interface LevelEditorProps {
  initialLevel?: LevelDefinition;
  onSaveLevel: (level: LevelDefinition) => void;
  onPlaytest: (level: LevelDefinition) => void;
  onBack: () => void;
}

const TOOL_ITEMS: { type: ObjectType | 'erase'; label: string }[] = [
  { type: 'block', label: 'Block' },
  { type: 'slab', label: 'Slab' },
  { type: 'spike', label: 'Spike' },
  { type: 'spike_down', label: 'Down Spike' },
  { type: 'saw', label: 'Saw' },
  { type: 'pad_yellow', label: 'Yellow Pad' },
  { type: 'pad_pink', label: 'Pink Pad' },
  { type: 'orb_yellow', label: 'Yellow Orb' },
  { type: 'orb_cyan', label: 'Cyan Orb' },
  { type: 'portal_cube', label: 'Cube Portal' },
  { type: 'portal_ship', label: 'Ship Portal' },
  { type: 'portal_wave', label: 'Wave Portal' },
  { type: 'portal_gravity_flip', label: 'Flip Grav' },
  { type: 'portal_gravity_normal', label: 'Norm Grav' },
  { type: 'portal_speed_15x', label: '1.5x Speed' },
  { type: 'portal_speed_2x', label: '2x Speed' },
  { type: 'coin', label: 'Star Coin' },
  { type: 'erase', label: 'Erase' },
];

const DEFAULT_EDITOR_THEME = {
  bgTop: '#0B1120',
  bgBottom: '#15223B',
  gridColor: 'rgba(56, 189, 248, 0.10)',
  groundFill: '#0F172A',
  groundLine: '#38BDF8',
  blockFill: '#1E293B',
  blockStroke: '#38BDF8',
  accent: '#38BDF8',
};

export const LevelEditor: React.FC<LevelEditorProps> = ({
  initialLevel,
  onSaveLevel,
  onPlaytest,
  onBack,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [levelId] = useState(() => initialLevel?.id ?? `custom_${Date.now()}`);
  const [name, setName] = useState(initialLevel?.name ?? 'My Custom Course');
  const [bpm, setBpm] = useState(initialLevel?.bpm ?? 132);
  const [objects, setObjects] = useState<LevelObject[]>(
    initialLevel?.objects ?? [
      { id: 'seed_1', type: 'spike', gx: 14, gy: 0 },
      { id: 'seed_2', type: 'block', gx: 20, gy: 0 },
      { id: 'seed_3', type: 'pad_yellow', gx: 20, gy: 1 },
    ]
  );
  const [activeTool, setActiveTool] = useState<ObjectType | 'erase'>('block');
  const [scrollGx, setScrollGx] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');

  const buildLevelObject = (): LevelDefinition => {
    const maxGx = objects.reduce((acc, o) => Math.max(acc, o.gx), 64);
    const sorted = [...objects].sort((a, b) => a.gx - b.gx);
    return {
      id: levelId,
      name: name.trim() || 'Untitled Course',
      subtitle: 'Custom Forge Level',
      difficulty: 'Custom',
      stars: 5,
      bpm: Math.max(80, Math.min(200, Number(bpm) || 132)),
      synthKey: 0,
      theme: initialLevel?.theme ?? DEFAULT_EDITOR_THEME,
      objects: sorted,
      lengthTiles: Math.max(80, maxGx + 18),
      isCustom: true,
    };
  };

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const groundScreenY = h - 56;
      ctx.fillStyle = '#0B1120';
      ctx.fillRect(0, 0, w, h);

      // Grid lines
      const visibleCols = Math.ceil(w / TILE) + 2;
      const visibleRows = Math.ceil(groundScreenY / TILE);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let c = 0; c <= visibleCols; c++) {
        const x = c * TILE;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, groundScreenY);
      }
      for (let r = 0; r <= visibleRows; r++) {
        const y = groundScreenY - r * TILE;
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      // Column tile numbers every 5 tiles
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.font = '500 10px JetBrains Mono, monospace';
      for (let c = 0; c <= visibleCols; c++) {
        const gx = scrollGx + c;
        if (gx % 5 === 0) {
          ctx.fillText(`${gx}`, c * TILE + 4, groundScreenY + 18);
        }
      }

      // Ground
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, groundScreenY, w, 56);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, groundScreenY);
      ctx.lineTo(w, groundScreenY);
      ctx.stroke();

      // Objects
      objects.forEach((obj) => {
        if (obj.gx < scrollGx - 1 || obj.gx > scrollGx + visibleCols + 1) return;
        const sx = (obj.gx - scrollGx) * TILE;
        const syTop = groundScreenY - (obj.gy + 1) * TILE;
        drawLevelObject(ctx, obj, sx, syTop, DEFAULT_EDITOR_THEME, 0, false);
      });
    };

    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [objects, scrollGx]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const groundScreenY = container.clientHeight - 56;
    if (y >= groundScreenY) return;

    const gx = scrollGx + Math.floor(x / TILE);
    const gy = Math.floor((groundScreenY - y) / TILE);
    if (gx < 4 || gy < 0 || gy > 11) return;

    setObjects((prev) => {
      const filtered = prev.filter((o) => !(o.gx === gx && o.gy === gy));
      if (activeTool === 'erase') {
        return filtered;
      }
      return [
        ...filtered,
        {
          id: `ed_${gx}_${gy}_${Date.now()}`,
          type: activeTool,
          gx,
          gy,
        },
      ];
    });
  };

  const handleCopyCode = async () => {
    const lvl = buildLevelObject();
    const code = encodeLevelCode(lvl);
    try {
      await navigator.clipboard.writeText(code);
      showToast('Level code copied to clipboard');
    } catch {
      setImportText(code);
      setImportOpen(true);
    }
  };

  const handleImportSubmit = () => {
    const decoded = decodeLevelCode(importText);
    if (!decoded) {
      showToast('Invalid level code');
      return;
    }
    setName(decoded.name);
    setBpm(decoded.bpm);
    setObjects(decoded.objects);
    setScrollGx(0);
    setImportOpen(false);
    setImportText('');
    showToast('Level imported');
  };

  return (
    <div className="h-full bg-[#0B1120] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-slate-800 px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-800 transition whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Menu
          </button>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={32}
            aria-label="Level name"
            className="h-[44px] w-40 sm:w-52 px-3 rounded-xl bg-slate-900 border border-slate-800 text-sm font-semibold text-white focus:outline-none focus:border-sky-400"
          />
          <label className="hidden md:flex items-center gap-2 text-xs text-slate-400">
            BPM
            <input
              type="number"
              min={80}
              max={200}
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="h-[44px] w-20 px-2.5 rounded-xl bg-slate-900 border border-slate-800 font-mono-num text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyCode}
            className="min-h-[44px] px-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-800 transition whitespace-nowrap"
          >
            <Copy className="w-4 h-4" />
            <span className="hidden sm:inline">Export</span>
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="min-h-[44px] px-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-800 transition whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Import</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveLevel(buildLevelObject());
              showToast('Saved to Custom Levels');
            }}
            className="min-h-[44px] px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-700 transition whitespace-nowrap"
          >
            <Save className="w-4 h-4 text-sky-400" />
            Save
          </button>
          <button
            type="button"
            onClick={() => {
              const lvl = buildLevelObject();
              onSaveLevel(lvl);
              onPlaytest(lvl);
            }}
            className="min-h-[44px] px-4 rounded-xl bg-sky-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 hover:bg-sky-300 transition whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            Playtest
          </button>
        </div>
      </header>

      {/* Canvas Grid Workspace */}
      <div ref={containerRef} className="relative flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasPointer}
          className="block w-full h-full cursor-crosshair touch-none-canvas"
        />

        {/* Scroll Controls Overlay */}
        <div className="absolute top-3 right-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setScrollGx((s) => Math.max(0, s - 8))}
            aria-label="Scroll left"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-900/90 border border-slate-700 flex items-center justify-center hover:bg-slate-800"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-700 font-mono-num text-xs text-slate-300">
            Tile {scrollGx}
          </span>
          <button
            type="button"
            onClick={() => setScrollGx((s) => s + 8)}
            aria-label="Scroll right"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-900/90 border border-slate-700 flex items-center justify-center hover:bg-slate-800"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setObjects([]);
              showToast('Cleared canvas');
            }}
            aria-label="Clear all objects"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-900/90 border border-slate-700 text-rose-400 flex items-center justify-center hover:bg-slate-800"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {statusMessage && (
          <div className="absolute top-3 left-3 px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold shadow-lg">
            {statusMessage}
          </div>
        )}
      </div>

      {/* Bottom Tool Palette */}
      <div className="border-t border-slate-800 bg-[#151E32] px-3 py-2.5 overflow-x-auto pb-safe">
        <div className="flex items-center gap-2 min-w-max">
          {TOOL_ITEMS.map((item) => {
            const active = activeTool === item.type;
            return (
              <button
                key={item.type}
                type="button"
                onClick={() => setActiveTool(item.type)}
                className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-sky-400 text-slate-950 border-sky-400'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                {item.type === 'erase' && <Eraser className="w-3.5 h-3.5" />}
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Import / Export Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#151E32] border border-slate-700 p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white">Import / Export Level Code</h3>
            <p className="mt-1 text-xs text-slate-400">
              Paste a shared DashForge level code below to load it into the editor.
            </p>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              rows={4}
              placeholder="Paste base64 level string..."
              className="mt-3 w-full rounded-xl bg-slate-900 border border-slate-700 p-3 font-mono-num text-xs text-slate-200 focus:outline-none focus:border-sky-400"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="min-h-[44px] px-4 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportSubmit}
                className="min-h-[44px] px-4 rounded-xl bg-sky-400 text-slate-950 text-xs font-bold hover:bg-sky-300"
              >
                Load Level
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
