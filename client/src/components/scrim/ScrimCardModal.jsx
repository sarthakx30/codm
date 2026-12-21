import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Download, Copy, Check, X, Swords, FileText } from 'lucide-react';
import { PALETTE, THEME_CLASSES } from '../../config/theme';
import { SERIES_FORMATS, defaultSeriesFormat, normalizeMode } from '../../config/matchOptions';
import { formatDiscordRecap } from '../../engine/seriesGrouping';

const TEAM_NAME_STORAGE_KEY = 'horizon_team_name';

function truncateText(ctx, text, maxWidth) {
  const str = String(text || '');
  if (ctx.measureText(str).width <= maxWidth) return str;
  let trimmed = str;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export default function ScrimCardModal({
  isOpen,
  onClose,
  selectedMatches = [],
  showToast
}) {
  const canvasRef = useRef(null);

  const [teamName, setTeamName] = useState(() => {
    try {
      return localStorage.getItem(TEAM_NAME_STORAGE_KEY) || 'HORIZON';
    } catch {
      return 'HORIZON';
    }
  });
  const [opponentName, setOpponentName] = useState('');
  const [seriesTitle, setSeriesTitle] = useState('OFFICIAL SCRIM SERIES');
  const [seriesFormat, setSeriesFormat] = useState('BEST OF 3');
  const [mvpOverride, setMvpOverride] = useState('');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(TEAM_NAME_STORAGE_KEY, teamName);
    } catch {}
  }, [teamName]);

  useEffect(() => {
    if (selectedMatches.length > 0) {
      const opp = selectedMatches.find(m => m.opponent)?.opponent || 'OPPONENT';
      setOpponentName(opp);
      setSeriesFormat(defaultSeriesFormat(selectedMatches.length));
      setMvpOverride('');
    }
  }, [selectedMatches]);

  const { wins, losses, mapProgression, squadStats, autoMvp, seriesDateLabel } = useMemo(() => {
    let w = 0;
    let l = 0;
    const playerMap = new Map();

    const progression = selectedMatches.map((m, idx) => {
      const isWin = m.result === 'W';
      if (isWin) w++;
      else l++;

      // Use actual MVP flag first, then highest impact
      const us = m.us || [];
      const topPlayer =
        us.find(p => p.mvp) ||
        us.slice().sort((a, b) => (b.impact || 0) - (a.impact || 0))[0] ||
        { name: 'N/A', kills: 0 };

      us.forEach(p => {
        const name = (p.name || 'Unknown').trim();
        const existing = playerMap.get(name) || {
          name,
          maps: 0,
          kills: 0,
          deaths: 0,
          assists: 0,
          score: 0,
          impact: 0,
          time: 0,
          mvps: 0
        };
        existing.maps += 1;
        existing.kills += p.kills || 0;
        existing.deaths += p.deaths || 0;
        existing.assists += p.assists || 0;
        existing.score += p.score || 0;
        existing.impact += p.impact || 0;
        existing.time += p.time || 0;
        if (p.mvp) existing.mvps += 1;
        playerMap.set(name, existing);
      });

      return {
        gameNum: idx + 1,
        mode: normalizeMode(m.mode) || m.mode || 'MODE',
        map: m.map || 'MAP',
        scoreUs: m.score_us || 0,
        scoreThem: m.score_them || 0,
        result: isWin ? 'WIN' : 'LOSS',
        topPlayerName: topPlayer.name
      };
    });

    const squad = Array.from(playerMap.values())
      .map(p => ({
        ...p,
        kd: p.deaths > 0 ? (p.kills / p.deaths).toFixed(2) : p.kills.toFixed(2),
        avgImpact: Math.round(p.impact / p.maps),
        avgScore: Math.round(p.score / p.maps)
      }))
      .sort((a, b) => b.mvps - a.mvps || b.avgImpact - a.avgImpact);

    const firstDateRaw = selectedMatches[0]?.played_at || selectedMatches[0]?.added_at || '';
    const parsedDate = firstDateRaw ? new Date(firstDateRaw) : new Date();
    const dateLabel = Number.isNaN(parsedDate.getTime())
      ? new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase()
      : parsedDate.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase();

    return {
      wins: w,
      losses: l,
      mapProgression: progression,
      squadStats: squad,
      autoMvp: squad[0] || null,
      seriesDateLabel: dateLabel
    };
  }, [selectedMatches]);

  const seriesMvp = useMemo(
    () => (mvpOverride ? squadStats.find(p => p.name === mvpOverride) || autoMvp : autoMvp),
    [mvpOverride, squadStats, autoMvp]
  );

  const drawGraphic = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 2400;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;

    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#06090e');
    bgGrad.addColorStop(0.5, '#0b121e');
    bgGrad.addColorStop(1, '#05070b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(34, 48, 70, 0.25)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 60) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 60) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    const isSeriesWin = wins > losses;
    const accentColor = isSeriesWin ? PALETTE.win : wins === losses ? PALETTE.primary : PALETTE.loss;
    const goldColor = PALETTE.primary;

    ctx.strokeStyle = 'rgba(53, 75, 109, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 40, W - 80, H - 80);

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 6;
    const b = 50;
    ctx.beginPath(); ctx.moveTo(35, 35 + b); ctx.lineTo(35, 35); ctx.lineTo(35 + b, 35); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W - 35 - b, 35); ctx.lineTo(W - 35, 35); ctx.lineTo(W - 35, 35 + b); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(35, H - 35 - b); ctx.lineTo(35, H - 35); ctx.lineTo(35 + b, H - 35); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W - 35 - b, H - 35); ctx.lineTo(W - 35, H - 35); ctx.lineTo(W - 35, H - 35 - b); ctx.stroke();

    // Header
    ctx.fillStyle = goldColor;
    ctx.font = '700 24px "Share Tech Mono", monospace';
    ctx.fillText('HORIZON // MATCH REPORT', 80, 95);

    ctx.fillStyle = '#7d90a6';
    ctx.font = '600 22px "Share Tech Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${seriesDateLabel}  |  ${seriesFormat.toUpperCase()}`, W - 80, 95);
    ctx.textAlign = 'left';

    ctx.strokeStyle = 'rgba(53, 75, 109, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(80, 115); ctx.lineTo(W - 80, 115); ctx.stroke();

    ctx.fillStyle = '#7d90a6';
    ctx.font = '700 26px "Rajdhani", sans-serif';
    ctx.fillText(truncateText(ctx, seriesTitle.toUpperCase(), 1600), 80, 155);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 84px "Teko", sans-serif';
    const safeTeam = truncateText(ctx, (teamName || 'HORIZON').toUpperCase(), 620);
    ctx.fillText(safeTeam, 80, 235);

    const teamW = ctx.measureText(safeTeam).width;
    ctx.fillStyle = goldColor;
    ctx.font = '700 52px "Teko", sans-serif';
    ctx.fillText('VS', 80 + teamW + 24, 235);

    const vsW = ctx.measureText('VS').width;
    ctx.fillStyle = '#a0aec0';
    ctx.font = '800 84px "Teko", sans-serif';
    const safeOpp = truncateText(ctx, (opponentName || 'OPPONENT').toUpperCase(), 800);
    ctx.fillText(safeOpp, 80 + teamW + 24 + vsW + 24, 235);

    const outcomeText = isSeriesWin ? 'VICTORY' : wins === losses ? 'DRAW' : 'DEFEAT';
    ctx.textAlign = 'right';
    ctx.fillStyle = accentColor;
    ctx.font = '700 40px "Rajdhani", sans-serif';
    ctx.fillText(outcomeText, W - 80, 175);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 110px "Teko", sans-serif';
    ctx.fillText(`${wins} - ${losses}`, W - 80, 255);
    ctx.textAlign = 'left';

    // Map cards
    const mapY = 280;
    const mapH = 160;
    const mapCount = mapProgression.length;
    const totalMapW = W - 160;
    const gap = 20;
    const cardW = (totalMapW - (mapCount - 1) * gap) / mapCount;

    mapProgression.forEach((m, idx) => {
      const cardX = 80 + idx * (cardW + gap);
      const isWin = m.result === 'WIN';
      const mAccent = isWin ? PALETTE.win : PALETTE.loss;

      ctx.fillStyle = '#111723';
      ctx.fillRect(cardX, mapY, cardW, mapH);
      ctx.strokeStyle = 'rgba(53, 75, 109, 0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cardX, mapY, cardW, mapH);
      ctx.fillStyle = mAccent;
      ctx.fillRect(cardX, mapY, 6, mapH);

      ctx.fillStyle = '#7d90a6';
      ctx.font = '700 18px "Share Tech Mono", monospace';
      ctx.fillText(`MAP ${m.gameNum}`, cardX + 20, mapY + 30);

      ctx.fillStyle = isWin ? 'rgba(16, 185, 129, 0.16)' : 'rgba(255, 51, 75, 0.16)';
      ctx.fillRect(cardX + cardW - 75, mapY + 12, 60, 24);
      ctx.strokeStyle = mAccent;
      ctx.strokeRect(cardX + cardW - 75, mapY + 12, 60, 24);
      ctx.fillStyle = mAccent;
      ctx.font = '700 14px "Rajdhani", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(m.result, cardX + cardW - 45, mapY + 29);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 28px "Teko", sans-serif';
      ctx.fillText(truncateText(ctx, m.map.toUpperCase(), cardW - 40), cardX + 20, mapY + 68);

      ctx.fillStyle = '#7d90a6';
      ctx.font = '600 17px "Rajdhani", sans-serif';
      ctx.fillText(m.mode.toUpperCase(), cardX + 20, mapY + 92);

      ctx.fillStyle = isWin ? PALETTE.win : '#f0f4f8';
      ctx.font = '700 36px "Teko", sans-serif';
      ctx.fillText(`${m.scoreUs} - ${m.scoreThem}`, cardX + 20, mapY + 135);

      ctx.fillStyle = '#7d90a6';
      ctx.font = '500 15px "Share Tech Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(truncateText(ctx, `MVP: ${m.topPlayerName}`, cardW * 0.58), cardX + cardW - 15, mapY + 135);
      ctx.textAlign = 'left';
    });

    // Squad table + MVP spotlight
    const tableY = 475;
    const tableW = 1580;
    const spotlightX = 80 + tableW + 30;
    const spotlightW = W - 80 - spotlightX;
    const tableH = H - tableY - 110;

    ctx.fillStyle = '#0c111a';
    ctx.fillRect(80, tableY, tableW, tableH);
    ctx.strokeStyle = 'rgba(53, 75, 109, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(80, tableY, tableW, tableH);

    ctx.fillStyle = '#161e2e';
    ctx.fillRect(80, tableY, tableW, 55);

    ctx.fillStyle = goldColor;
    ctx.font = '700 22px "Rajdhani", sans-serif';
    ctx.fillText('SQUAD SUMMARY', 105, tableY + 36);

    const cols = [
      { label: 'MAPS', x: 460, align: 'center' },
      { label: 'KILLS', x: 570, align: 'center' },
      { label: 'DEATHS', x: 690, align: 'center' },
      { label: 'K/D', x: 820, align: 'center' },
      { label: 'ASSISTS', x: 960, align: 'center' },
      { label: 'HILL', x: 1090, align: 'center' },
      { label: 'MVPS', x: 1230, align: 'center' },
      { label: 'AVG IMP', x: 1390, align: 'center' }
    ];

    ctx.font = '700 15px "Share Tech Mono", monospace';
    ctx.fillStyle = '#7d90a6';
    cols.forEach(c => {
      ctx.textAlign = c.align;
      ctx.fillText(c.label, c.x, tableY + 36);
    });
    ctx.textAlign = 'left';

    const rowH = 68;
    squadStats.slice(0, 7).forEach((p, idx) => {
      const rY = tableY + 55 + idx * rowH;
      const isMvp = seriesMvp && p.name === seriesMvp.name;
      if (idx % 2 === 1) {
        ctx.fillStyle = 'rgba(22, 30, 46, 0.4)';
        ctx.fillRect(80, rY, tableW, rowH);
      }
      ctx.strokeStyle = 'rgba(34, 48, 70, 0.4)';
      ctx.beginPath(); ctx.moveTo(80, rY + rowH); ctx.lineTo(80 + tableW, rY + rowH); ctx.stroke();

      if (isMvp) {
        ctx.fillStyle = goldColor;
        ctx.fillRect(80, rY, 4, rowH);
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "Rajdhani", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(truncateText(ctx, p.name, 290), 105, rY + 40);
      if (isMvp) {
        ctx.fillStyle = goldColor;
        ctx.font = '700 12px "Share Tech Mono", monospace';
        ctx.fillText('★ SERIES MVP', 105, rY + 58);
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#7d90a6'; ctx.font = '600 20px "Share Tech Mono", monospace';
      ctx.fillText(String(p.maps), 460, rY + 42);
      ctx.fillStyle = '#ffffff'; ctx.font = '700 26px "Teko", sans-serif';
      ctx.fillText(String(p.kills), 570, rY + 42);
      ctx.fillStyle = '#ff7b88';
      ctx.fillText(String(p.deaths), 690, rY + 42);
      ctx.fillStyle = parseFloat(p.kd) >= 1.25 ? PALETTE.win : '#ffffff';
      ctx.fillText(p.kd, 820, rY + 42);
      ctx.fillStyle = '#7d90a6'; ctx.font = '600 20px "Share Tech Mono", monospace';
      ctx.fillText(String(p.assists), 960, rY + 42);
      const objText = p.time > 0 ? (p.time >= 60 ? `${Math.floor(p.time / 60)}m${p.time % 60}s` : `${p.time}s`) : '—';
      ctx.fillStyle = goldColor;
      ctx.fillText(objText, 1090, rY + 42);
      ctx.fillStyle = '#ffd700'; ctx.font = '700 26px "Teko", sans-serif';
      ctx.fillText(String(p.mvps), 1230, rY + 42);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(String(p.avgImpact), 1390, rY + 42);
    });

    // MVP Spotlight
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111723';
    ctx.fillRect(spotlightX, tableY, spotlightW, tableH);
    ctx.strokeStyle = goldColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(spotlightX, tableY, spotlightW, tableH);

    ctx.fillStyle = 'rgba(245, 183, 0, 0.12)';
    ctx.fillRect(spotlightX, tableY, spotlightW, 60);
    ctx.fillStyle = goldColor;
    ctx.font = '800 24px "Rajdhani", sans-serif';
    ctx.fillText('★ SERIES MVP SPOTLIGHT', spotlightX + 30, tableY + 40);

    if (seriesMvp) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 56px "Teko", sans-serif';
      ctx.fillText(truncateText(ctx, seriesMvp.name.toUpperCase(), spotlightW - 60), spotlightX + 30, tableY + 130);

      ctx.fillStyle = '#7d90a6';
      ctx.font = '700 18px "Share Tech Mono", monospace';
      ctx.fillText(`PLAYED ${seriesMvp.maps} OF ${mapCount} ${mapCount === 1 ? 'MAP' : 'MAPS'}`, spotlightX + 30, tableY + 160);

      const statBoxY = tableY + 185;
      const statBoxW = (spotlightW - 60 - 20) / 2;
      const statBoxH = 110;

      const drawBox = (x, y, label, val, valColor) => {
        ctx.fillStyle = '#0c111a';
        ctx.fillRect(x, y, statBoxW, statBoxH);
        ctx.strokeStyle = 'rgba(53, 75, 109, 0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, statBoxW, statBoxH);
        ctx.fillStyle = '#7d90a6';
        ctx.font = '700 14px "Share Tech Mono", monospace';
        ctx.fillText(label, x + 15, y + 30);
        ctx.fillStyle = valColor;
        ctx.font = '800 52px "Teko", sans-serif';
        ctx.fillText(val, x + 15, y + 85);
      };

      drawBox(spotlightX + 30, statBoxY, 'SERIES K/D', seriesMvp.kd, isSeriesWin ? PALETTE.win : '#ffffff');
      drawBox(spotlightX + 30 + statBoxW + 20, statBoxY, 'AVG IMPACT', String(seriesMvp.avgImpact), goldColor);
      drawBox(spotlightX + 30, statBoxY + statBoxH + 20, 'TOTAL KILLS', String(seriesMvp.kills), '#ffffff');
      drawBox(spotlightX + 30 + statBoxW + 20, statBoxY + statBoxH + 20, 'MAP MVPS', String(seriesMvp.mvps), '#ffd700');

      const stampY = statBoxY + statBoxH * 2 + 45;
      ctx.fillStyle = isSeriesWin ? 'rgba(16, 185, 129, 0.08)' : 'rgba(245, 183, 0, 0.08)';
      ctx.fillRect(spotlightX + 30, stampY, spotlightW - 60, 70);
      ctx.strokeStyle = isSeriesWin ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 183, 0, 0.35)';
      ctx.strokeRect(spotlightX + 30, stampY, spotlightW - 60, 70);
      ctx.fillStyle = isSeriesWin ? PALETTE.win : goldColor;
      ctx.font = '700 16px "Share Tech Mono", monospace';
      ctx.fillText(
        isSeriesWin ? 'SERIES STANDOUT // TOP IMPACT' : 'TOP PERFORMER IN DEFEAT',
        spotlightX + 45,
        stampY + 42
      );
    }

    ctx.fillStyle = '#7d90a6';
    ctx.font = '600 16px "Share Tech Mono", monospace';
    ctx.fillText('HORIZON TATTA // CODM MATCH ANALYTICS', 80, H - 55);
    ctx.textAlign = 'right';
    ctx.fillText(seriesDateLabel, W - 80, H - 55);
    ctx.textAlign = 'left';
  };

  useEffect(() => {
    if (!isOpen || selectedMatches.length === 0) return;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => drawGraphic());
    } else {
      drawGraphic();
    }
  }, [isOpen, selectedMatches, teamName, opponentName, seriesTitle, seriesFormat, wins, losses, squadStats, seriesMvp, seriesDateLabel]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setDownloading(true);
    try {
      const dataUrl = canvas.toDataURL('image/png', 1.0);
      const link = document.createElement('a');
      const cleanOpp = (opponentName || 'opponent').toLowerCase().replace(/\s+/g, '_');
      link.download = `horizon_${teamName.toLowerCase()}_vs_${cleanOpp}.png`;
      link.href = dataUrl;
      link.click();
      if (showToast) showToast('Scrim card PNG downloaded.');
    } catch (err) {
      if (showToast) showToast(`Download failed: ${err.message}`);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyClipboard = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async blob => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
        if (showToast) showToast('Image copied for Discord.');
      } catch {
        if (showToast) showToast('Clipboard write blocked. Use Download instead.');
      }
    }, 'image/png');
  };

  const handleCopyText = async () => {
    const text = formatDiscordRecap(selectedMatches, { teamName, opponent: opponentName });
    try {
      await navigator.clipboard.writeText(text);
      if (showToast) showToast('Discord text recap copied.');
    } catch {
      if (showToast) showToast('Could not access clipboard.');
    }
  };

  if (!isOpen || selectedMatches.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="bg-[#0c111a] border border-[#223046] w-full max-w-5xl max-h-[92vh] flex flex-col clip-corner shadow-2xl">
        <div className="p-3 sm:p-4 border-b border-[#223046] flex items-center justify-between gap-2 bg-[#111723]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Swords size={18} className="text-[#f5b700]" />
            <h2 className="text-sm sm:text-base font-display font-medium text-white tracking-wider m-0">
              SCRIM CARD GENERATOR ({selectedMatches.length} {selectedMatches.length === 1 ? 'MAP' : 'MAPS'})
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal" className="p-1.5 text-[#7d90a6] hover:text-white cursor-pointer">
            <X size={20} />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          <div className="bg-[#111723] border border-[#223046] p-3 rounded-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs font-mono-num">
            <label className="block">
              <span className="block text-[10px] text-[#7d90a6] uppercase mb-1">Team Name</span>
              <input type="text" value={teamName} onChange={e => setTeamName(e.target.value)} className="w-full bg-[#080c14] border border-[#354b6d] text-white px-2.5 py-1.5 rounded-sm" />
            </label>
            <label className="block">
              <span className="block text-[10px] text-[#7d90a6] uppercase mb-1">Opponent</span>
              <input type="text" value={opponentName} onChange={e => setOpponentName(e.target.value)} className="w-full bg-[#080c14] border border-[#354b6d] text-white px-2.5 py-1.5 rounded-sm" />
            </label>
            <label className="block">
              <span className="block text-[10px] text-[#7d90a6] uppercase mb-1">Event / Title</span>
              <input type="text" value={seriesTitle} onChange={e => setSeriesTitle(e.target.value)} className="w-full bg-[#080c14] border border-[#354b6d] text-white px-2.5 py-1.5 rounded-sm" />
            </label>
            <label className="block">
              <span className="block text-[10px] text-[#7d90a6] uppercase mb-1">Format</span>
              <select value={seriesFormat} onChange={e => setSeriesFormat(e.target.value)} className="w-full bg-[#080c14] border border-[#354b6d] text-white px-2.5 py-1.5 rounded-sm">
                {SERIES_FORMATS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="block text-[10px] text-[#7d90a6] uppercase mb-1">Series MVP</span>
              <select value={mvpOverride} onChange={e => setMvpOverride(e.target.value)} className="w-full bg-[#080c14] border border-[#354b6d] text-white px-2.5 py-1.5 rounded-sm">
                <option value="">Auto ({autoMvp?.name || 'N/A'})</option>
                {squadStats.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
              </select>
            </label>
          </div>

          <div className="bg-[#080c14] border border-[#223046] p-2 flex items-center justify-center rounded-sm">
            <canvas ref={canvasRef} className="w-full h-auto max-h-[56vh] object-contain rounded-xs" />
          </div>
        </div>

        <div className="p-3.5 border-t border-[#223046] bg-[#111723] flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <span className="text-[11px] font-mono-num text-[#7d90a6]">2400 × 1350 px · {seriesDateLabel}</span>
          <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
            <button type="button" onClick={handleCopyText} className={`flex-1 sm:flex-initial px-3 py-2 ${THEME_CLASSES.btnGhost} text-xs rounded-sm flex items-center justify-center gap-1.5 cursor-pointer`}>
              <FileText size={13} />
              COPY TEXT
            </button>
            <button type="button" onClick={handleCopyClipboard} className={`flex-1 sm:flex-initial px-4 py-2 ${THEME_CLASSES.btnSecondary} text-xs rounded-sm flex items-center justify-center gap-1.5 cursor-pointer`}>
              {copied ? <Check size={13} className="text-[#10b981]" /> : <Copy size={13} />}
              {copied ? 'COPIED' : 'COPY PNG'}
            </button>
            <button type="button" disabled={downloading} onClick={handleDownload} className={`flex-1 sm:flex-initial px-5 py-2 ${THEME_CLASSES.btnPrimary} text-xs rounded-sm flex items-center justify-center gap-1.5 cursor-pointer`}>
              <Download size={13} />
              DOWNLOAD PNG
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
