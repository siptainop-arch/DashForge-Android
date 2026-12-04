import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Palette,
  PenTool,
  Play,
  Plus,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { synthEngine } from './audio/synthEngine';
import { GameCanvas } from './components/GameCanvas';
import { GarageView } from './components/GarageView';
import { LevelEditor } from './components/LevelEditor';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { CAMPAIGN_LEVELS } from './data/levels';
import { drawPlayerCube } from './engine/renderer';
import { GameScreen, LevelDefinition, PlayerCustomization, SaveData } from './types/game';
import { getLevelStats, loadSaveData, persistSaveData } from './utils/storage';

export default function App() {
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<GameScreen>('MENU');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeLevel, setActiveLevel] = useState<LevelDefinition | null>(null);
  const [editingLevel, setEditingLevel] = useState<LevelDefinition | undefined>(undefined);
  const [tab, setTab] = useState<'campaign' | 'custom'>('campaign');

  const heroCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    synthEngine.setMuted(saveData.muted);
    synthEngine.setVolume(saveData.volume);
    persistSaveData(saveData);
  }, [saveData]);

  const currentList = tab === 'campaign' ? CAMPAIGN_LEVELS : saveData.customLevels;
  const selectedLevel =
    currentList[Math.min(selectedIndex, Math.max(0, currentList.length - 1))] ?? null;

  // Animated hero backdrop canvas on main menu
  useEffect(() => {
    if (screen !== 'MENU') return;
    const canvas = heroCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = (now: number) => {
      const t = now / 1000;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) {
        rafId = requestAnimationFrame(render);
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const theme = selectedLevel?.theme ?? CAMPAIGN_LEVELS[0].theme;
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, theme.bgTop);
      grad.addColorStop(1, theme.bgBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Scrolling subtle grid
      const step = 48;
      const ox = (t * 55) % step;
      ctx.strokeStyle = theme.gridColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = -ox; x < w; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 0; y < h; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      // Floor & silhouette spikes
      const floorY = h - 38;
      ctx.fillStyle = theme.groundFill;
      ctx.fillRect(0, floorY, w, 38);
      ctx.strokeStyle = theme.groundLine;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, floorY);
      ctx.lineTo(w, floorY);
      ctx.stroke();

      // Animated hopping cube
      const cycle = (t * 1.45) % 1;
      const jumpArc = cycle < 0.45 ? Math.sin((cycle / 0.45) * Math.PI) * 62 : 0;
      const rot = cycle < 0.45 ? (cycle / 0.45) * (Math.PI / 2) : 0;
      drawPlayerCube(ctx, w * 0.5, floorY - 24 - jumpArc, 48, rot, saveData.customization);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [screen, selectedLevel, saveData.customization]);

  const handleToggleMute = useCallback(() => {
    setSaveData((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleProgressUpdate = useCallback(
    (
      levelId: string,
      percent: number,
      isPractice: boolean,
      completed: boolean,
      collectedCoins: string[],
      incrementAttempt: boolean
    ) => {
      setSaveData((prev) => {
        const existing = getLevelStats(prev, levelId);
        const mergedCoins = Array.from(new Set([...existing.coins, ...collectedCoins]));
        return {
          ...prev,
          progress: {
            ...prev.progress,
            [levelId]: {
              bestPercent: isPractice
                ? existing.bestPercent
                : Math.max(existing.bestPercent, percent),
              practiceBestPercent: isPractice
                ? Math.max(existing.practiceBestPercent, percent)
                : existing.practiceBestPercent,
              attempts: existing.attempts + (incrementAttempt ? 1 : 0),
              completed: existing.completed || completed,
              coins: mergedCoins,
            },
          },
        };
      });
    },
    []
  );

  const handleUpdateCustomization = useCallback((next: PlayerCustomization) => {
    setSaveData((prev) => ({ ...prev, customization: next }));
  }, []);

  const handleSaveCustomLevel = useCallback((level: LevelDefinition) => {
    setSaveData((prev) => {
      const idx = prev.customLevels.findIndex((l) => l.id === level.id);
      const nextCustom =
        idx >= 0
          ? prev.customLevels.map((l, i) => (i === idx ? level : l))
          : [level, ...prev.customLevels];
      return { ...prev, customLevels: nextCustom };
    });
  }, []);

  const handleDeleteCustomLevel = (id: string) => {
    setSaveData((prev) => ({
      ...prev,
      customLevels: prev.customLevels.filter((l) => l.id !== id),
    }));
    setSelectedIndex(0);
  };

  const launchLevel = (level: LevelDefinition) => {
    synthEngine.unlock();
    setActiveLevel(level);
    setScreen('PLAYING');
  };

  const summaryStats = useMemo(() => {
    const completedCount = CAMPAIGN_LEVELS.filter(
      (l) => saveData.progress[l.id]?.completed
    ).length;
    const totalCoins = Object.values(saveData.progress).reduce(
      (acc, st) => acc + st.coins.length,
      0
    );
    return { completedCount, totalCoins };
  }, [saveData.progress]);

  if (screen === 'PLAYING' && activeLevel) {
    const campaignIdx = CAMPAIGN_LEVELS.findIndex((l) => l.id === activeLevel.id);
    const hasNext = campaignIdx >= 0 && campaignIdx < CAMPAIGN_LEVELS.length - 1;
    return (
      <div className="h-full w-full bg-[#0B1120]">
        <GameCanvas
          key={activeLevel.id}
          level={activeLevel}
          customization={saveData.customization}
          muted={saveData.muted}
          onToggleMute={handleToggleMute}
          onExit={() => {
            setScreen('MENU');
            setActiveLevel(null);
          }}
          onNextLevel={
            hasNext ? () => launchLevel(CAMPAIGN_LEVELS[campaignIdx + 1]) : undefined
          }
          onProgressUpdate={handleProgressUpdate}
        />
        <OfflineIndicator />
      </div>
    );
  }

  if (screen === 'GARAGE') {
    return (
      <div className="h-full overflow-y-auto bg-[#0B1120]">
        <GarageView
          saveData={saveData}
          onUpdateCustomization={handleUpdateCustomization}
          onBack={() => setScreen('MENU')}
        />
        <OfflineIndicator />
      </div>
    );
  }

  if (screen === 'EDITOR') {
    return (
      <div className="h-full w-full bg-[#0B1120]">
        <LevelEditor
          initialLevel={editingLevel}
          onSaveLevel={handleSaveCustomLevel}
          onPlaytest={(lvl) => {
            setEditingLevel(lvl);
            launchLevel(lvl);
          }}
          onBack={() => setScreen('MENU')}
        />
        <OfflineIndicator />
      </div>
    );
  }

  const selectedStats = selectedLevel ? getLevelStats(saveData, selectedLevel.id) : null;

  return (
    <div className="min-h-full bg-[#0B1120] text-slate-100 flex flex-col">
      {/* Three-Zone Top Bar */}
      <header className="border-b border-slate-800/80 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-8">
        <span className="font-display text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
          DashForge
        </span>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={() => setTab('campaign')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
              tab === 'campaign' ? 'text-white underline underline-offset-8 decoration-sky-400' : ''
            }`}
          >
            Campaign
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('custom');
              setSelectedIndex(0);
            }}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
              tab === 'custom' ? 'text-white underline underline-offset-8 decoration-sky-400' : ''
            }`}
          >
            Custom Levels
          </button>
          <button
            type="button"
            onClick={() => setScreen('GARAGE')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Icon Garage
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingLevel(undefined);
              setScreen('EDITOR');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Level Editor
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => selectedLevel && launchLevel(selectedLevel)}
            disabled={!selectedLevel}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-sky-400 text-slate-950 font-bold text-xs hover:bg-sky-300 disabled:opacity-40 transition whitespace-nowrap shrink-0"
          >
            Play Level
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-8">
        {/* Hero Stage + Selected Level Panel */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Interactive Preview Window */}
          <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-slate-800 bg-[#151E32] flex flex-col">
            <div className="relative h-52 sm:h-64 w-full">
              <canvas ref={heroCanvasRef} className="block w-full h-full" />
              <div className="absolute top-3 right-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={saveData.muted ? 'Unmute audio' : 'Mute audio'}
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-950/70 border border-slate-700/70 flex items-center justify-center text-slate-200 hover:bg-slate-900 transition"
                >
                  {saveData.muted ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="p-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  Rhythm Platforming in Your Pocket
                </h1>
                <p className="mt-1 text-sm text-slate-400">
                  {summaryStats.completedCount} of {CAMPAIGN_LEVELS.length} stages cleared ·{' '}
                  {summaryStats.totalCoins} Star Coins
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setScreen('GARAGE')}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 hover:bg-slate-800 transition whitespace-nowrap"
                >
                  <Palette className="w-4 h-4 text-sky-400" />
                  Garage
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingLevel(undefined);
                    setScreen('EDITOR');
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 hover:bg-slate-800 transition whitespace-nowrap"
                >
                  <PenTool className="w-4 h-4 text-amber-400" />
                  Editor
                </button>
              </div>
            </div>
          </div>

          {/* Active Level Card */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#151E32] p-6 flex flex-col justify-between">
            {selectedLevel && selectedStats ? (
              <>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-400">
                      {selectedLevel.difficulty} · {selectedLevel.stars} Stars ·{' '}
                      <span className="font-mono-num">{selectedLevel.bpm} BPM</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedIndex((i) => (i - 1 + currentList.length) % currentList.length)
                        }
                        aria-label="Previous level"
                        className="min-h-[40px] min-w-[40px] rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center hover:bg-slate-800"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedIndex((i) => (i + 1) % currentList.length)}
                        aria-label="Next level"
                        className="min-h-[40px] min-w-[40px] rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center hover:bg-slate-800"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <h2 className="mt-3 text-2xl font-extrabold text-white">{selectedLevel.name}</h2>
                  <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
                    {selectedLevel.subtitle}
                  </p>

                  {/* Progress Bars */}
                  <div className="mt-6 space-y-3">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-slate-300 font-medium">Normal Mode</span>
                        <span className="font-mono-num font-bold text-white">
                          {selectedStats.bestPercent}%
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${selectedStats.bestPercent}%`,
                            backgroundColor: selectedLevel.theme.accent,
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-slate-400 font-medium">Practice Mode</span>
                        <span className="font-mono-num font-semibold text-emerald-400">
                          {selectedStats.practiceBestPercent}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${selectedStats.practiceBestPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between text-xs text-slate-400 font-mono-num border-t border-slate-800 pt-4">
                    <span>Attempts: {selectedStats.attempts}</span>
                    <span>Coins: {selectedStats.coins.length} / 3</span>
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => launchLevel(selectedLevel)}
                    className="min-h-[48px] flex-1 rounded-xl bg-sky-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 hover:bg-sky-300 active:scale-[0.98] transition"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Start Run
                  </button>
                  {selectedLevel.isCustom && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLevel(selectedLevel);
                          setScreen('EDITOR');
                        }}
                        aria-label="Edit custom level"
                        className="min-h-[48px] min-w-[48px] rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center hover:bg-slate-800"
                      >
                        <PenTool className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomLevel(selectedLevel.id)}
                        aria-label="Delete custom level"
                        className="min-h-[48px] min-w-[48px] rounded-xl bg-slate-900 border border-slate-700 text-rose-400 flex items-center justify-center hover:bg-slate-800"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-8">
                <h2 className="text-lg font-bold text-white">No Custom Levels Yet</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Create your own spike and portal obstacle course in the Level Editor.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingLevel(undefined);
                    setScreen('EDITOR');
                  }}
                  className="mt-5 min-h-[44px] px-5 rounded-xl bg-sky-400 text-slate-950 font-bold text-sm flex items-center gap-2 hover:bg-sky-300 transition"
                >
                  <Plus className="w-4 h-4" />
                  Create First Level
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Level Directory Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#151E32] border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setTab('campaign');
                  setSelectedIndex(0);
                }}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  tab === 'campaign'
                    ? 'bg-sky-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Campaign Stages
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('custom');
                  setSelectedIndex(0);
                }}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  tab === 'custom'
                    ? 'bg-sky-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Custom ({saveData.customLevels.length})
              </button>
            </div>

            {tab === 'custom' && (
              <button
                type="button"
                onClick={() => {
                  setEditingLevel(undefined);
                  setScreen('EDITOR');
                }}
                className="min-h-[44px] px-4 rounded-xl bg-slate-800 border border-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 hover:bg-slate-700 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                New Level
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {currentList.map((lvl, idx) => {
              const st = getLevelStats(saveData, lvl.id);
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  onDoubleClick={() => launchLevel(lvl)}
                  className={`text-left rounded-2xl p-4 border transition flex flex-col justify-between gap-4 ${
                    isSelected
                      ? 'bg-[#1A2640] border-sky-400'
                      : 'bg-[#151E32] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="text-xs text-slate-400 font-mono-num">
                      {lvl.difficulty} · {lvl.bpm} BPM
                    </div>
                    <h3 className="mt-1 text-base font-bold text-white truncate">{lvl.name}</h3>
                    <p className="mt-1 text-xs text-slate-400 line-clamp-2">{lvl.subtitle}</p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-mono-num mb-1.5">
                      <span className="text-slate-400">Best</span>
                      <span className={st.completed ? 'text-emerald-400 font-bold' : 'text-white'}>
                        {st.bestPercent}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${st.bestPercent}%`,
                          backgroundColor: lvl.theme.accent,
                        }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      <OfflineIndicator />
    </div>
  );
}
