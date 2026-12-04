import React, { useEffect, useMemo, useRef } from 'react';
import { ArrowLeft, Check, Lock } from 'lucide-react';
import { COLOR_SWATCHES, CUBE_SKINS, SHIP_SKINS } from '../data/levels';
import { drawPlayerCube, drawPlayerShip } from '../engine/renderer';
import { PlayerCustomization, SaveData, TrailStyle } from '../types/game';

interface GarageViewProps {
  saveData: SaveData;
  onUpdateCustomization: (next: PlayerCustomization) => void;
  onBack: () => void;
}

export const GarageView: React.FC<GarageViewProps> = ({
  saveData,
  onUpdateCustomization,
  onBack,
}) => {
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const { customization, progress } = saveData;

  const unlockMetrics = useMemo(() => {
    const entries = Object.values(progress);
    const completedCount = entries.filter((e) => e.completed).length;
    const maxPercent = entries.reduce((acc, e) => Math.max(acc, e.bestPercent), 0);
    const totalCoins = entries.reduce((acc, e) => acc + e.coins.length, 0);
    return {
      completedStereo: Boolean(progress['stereo-pulse']?.completed),
      completedPolargeist: Boolean(progress['polargeist-vault']?.completed),
      completedBase: Boolean(progress['base-aftermath']?.completed),
      completedCount,
      maxPercent,
      totalCoins,
    };
  }, [progress]);

  const isCubeUnlocked = (id: number) => {
    if (id === 0) return true;
    if (id === 1) return unlockMetrics.completedStereo;
    if (id === 2) return unlockMetrics.completedPolargeist;
    if (id === 3) return unlockMetrics.totalCoins >= 4;
    if (id === 4) return unlockMetrics.completedBase;
    return false;
  };

  const isShipUnlocked = (id: number) => {
    if (id === 0) return true;
    if (id === 1) return unlockMetrics.maxPercent >= 50;
    if (id === 2) return unlockMetrics.completedCount >= 2;
    if (id === 3) return unlockMetrics.totalCoins >= 6;
    return false;
  };

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = (now: number) => {
      const t = now / 1000;
      const w = 320;
      const h = 140;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== w * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = '#0B1120';
      ctx.fillRect(0, 0, w, h);

      // Subtle floor line
      ctx.strokeStyle = customization.primaryColor;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, 110);
      ctx.lineTo(w - 20, 110);
      ctx.stroke();
      ctx.globalAlpha = 1;

      const bob = Math.sin(t * 3.2) * 4;
      drawPlayerCube(ctx, 100, 74 + bob, 48, Math.sin(t * 1.4) * 0.14, customization);
      drawPlayerShip(ctx, 220, 74 - bob, 48, Math.cos(t * 2.2) * 0.12, 1, customization);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [customization]);

  const trails: { id: TrailStyle; label: string }[] = [
    { id: 'solid', label: 'Square Ribbon' },
    { id: 'dots', label: 'Pulse Dots' },
    { id: 'pulse', label: 'Streak' },
  ];

  return (
    <div className="min-h-full bg-[#0B1120] text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-sm font-medium flex items-center gap-2 hover:bg-slate-800 transition whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">Icon Garage</h1>
        <div className="text-xs font-mono-num text-amber-400 whitespace-nowrap shrink-0">
          {unlockMetrics.totalCoins} Star Coins
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 py-6 space-y-8">
        {/* Live Preview Stage */}
        <section className="rounded-2xl bg-[#151E32] border border-slate-800 p-5 flex flex-col md:flex-row items-center gap-6">
          <canvas
            ref={previewRef}
            className="w-[320px] h-[140px] rounded-xl border border-slate-800 shrink-0"
          />
          <div className="flex-1 text-center md:text-left">
            <h2 className="text-lg font-bold text-white">Active Loadout</h2>
            <p className="mt-1 text-sm text-slate-400">
              Complete campaign levels and collect Star Coins to unlock additional geometric icons.
            </p>
            <div className="mt-3 text-xs text-slate-400 font-mono-num">
              {CUBE_SKINS[customization.cubeSkin]?.name} · {SHIP_SKINS[customization.shipSkin]?.name}
            </div>
          </div>
        </section>

        {/* Cube & Ship Skins */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-2xl bg-[#151E32] border border-slate-800 p-5">
            <h2 className="text-base font-bold text-white">Cube Icons</h2>
            <div className="mt-4 space-y-2.5">
              {CUBE_SKINS.map((skin) => {
                const unlocked = isCubeUnlocked(skin.id);
                const selected = customization.cubeSkin === skin.id;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onUpdateCustomization({ ...customization, cubeSkin: skin.id })}
                    className={`w-full min-h-[52px] px-4 py-3 rounded-xl border text-left flex items-center justify-between gap-3 transition ${
                      selected
                        ? 'bg-sky-400/15 border-sky-400 text-white'
                        : unlocked
                          ? 'bg-slate-900/70 border-slate-800 text-slate-200 hover:border-slate-700'
                          : 'bg-slate-900/35 border-slate-800/60 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold">{skin.name}</div>
                      <div className="text-xs text-slate-400">{skin.unlockHint}</div>
                    </div>
                    {selected ? (
                      <Check className="w-5 h-5 text-sky-400 shrink-0" />
                    ) : !unlocked ? (
                      <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl bg-[#151E32] border border-slate-800 p-5 space-y-6">
            <div>
              <h2 className="text-base font-bold text-white">Ship Hulls</h2>
              <div className="mt-4 space-y-2.5">
                {SHIP_SKINS.map((skin) => {
                  const unlocked = isShipUnlocked(skin.id);
                  const selected = customization.shipSkin === skin.id;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onUpdateCustomization({ ...customization, shipSkin: skin.id })}
                      className={`w-full min-h-[52px] px-4 py-3 rounded-xl border text-left flex items-center justify-between gap-3 transition ${
                        selected
                          ? 'bg-sky-400/15 border-sky-400 text-white'
                          : unlocked
                            ? 'bg-slate-900/70 border-slate-800 text-slate-200 hover:border-slate-700'
                            : 'bg-slate-900/35 border-slate-800/60 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold">{skin.name}</div>
                        <div className="text-xs text-slate-400">{skin.unlockHint}</div>
                      </div>
                      {selected ? (
                        <Check className="w-5 h-5 text-sky-400 shrink-0" />
                      ) : !unlocked ? (
                        <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color Palettes */}
            <div className="pt-4 border-t border-slate-800 space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Primary Color</div>
                <div className="flex flex-wrap gap-2">
                  {COLOR_SWATCHES.map((hex) => (
                    <button
                      key={`p_${hex}`}
                      type="button"
                      aria-label={`Primary color ${hex}`}
                      onClick={() => onUpdateCustomization({ ...customization, primaryColor: hex })}
                      className={`w-10 h-10 rounded-xl border-2 transition ${
                        customization.primaryColor === hex
                          ? 'border-white scale-105'
                          : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Secondary Accent</div>
                <div className="flex flex-wrap gap-2">
                  {COLOR_SWATCHES.map((hex) => (
                    <button
                      key={`s_${hex}`}
                      type="button"
                      aria-label={`Secondary color ${hex}`}
                      onClick={() =>
                        onUpdateCustomization({ ...customization, secondaryColor: hex })
                      }
                      className={`w-10 h-10 rounded-xl border-2 transition ${
                        customization.secondaryColor === hex
                          ? 'border-white scale-105'
                          : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Trail Style</div>
                <div className="flex flex-wrap gap-2">
                  {trails.map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => onUpdateCustomization({ ...customization, trailStyle: tr.id })}
                      className={`min-h-[44px] px-4 rounded-xl border text-xs font-semibold transition ${
                        customization.trailStyle === tr.id
                          ? 'bg-sky-400 text-slate-950 border-sky-400'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {tr.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
