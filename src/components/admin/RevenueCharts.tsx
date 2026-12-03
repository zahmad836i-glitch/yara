import { useState } from 'react';
import { formatMillionLabel } from '../../utils/vip';

export type RevenuePeriod = 'daily' | 'weekly' | 'monthly';

export interface RevenueSeriesPoint {
  label: string;
  coinsVolume: number;
  usdEstimate: number;
  transactions: number;
}

interface RevenueChartsProps {
  period: RevenuePeriod;
  onChangePeriod: (period: RevenuePeriod) => void;
  series: RevenueSeriesPoint[];
  totalRevenueUsd: number;
  totalVolumeCoins: number;
  activeHostsCount: number;
  onlineUsersCount: number;
}

export function RevenueCharts({
  period,
  onChangePeriod,
  series,
  totalRevenueUsd,
  totalVolumeCoins,
  activeHostsCount,
  onlineUsersCount,
}: RevenueChartsProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const safeSeries =
    series.length > 0
      ? series
      : [
          { label: 'P1', coinsVolume: 0, usdEstimate: 0, transactions: 0 },
          { label: 'P2', coinsVolume: 0, usdEstimate: 0, transactions: 0 },
          { label: 'P3', coinsVolume: 0, usdEstimate: 0, transactions: 0 },
          { label: 'P4', coinsVolume: 0, usdEstimate: 0, transactions: 0 },
        ];

  const maxUsd = Math.max(0, ...safeSeries.map((p) => p.usdEstimate));
  const maxCoins = Math.max(0, ...safeSeries.map((p) => p.coinsVolume));

  const chartWidth = 640;
  const chartHeight = 200;
  const padX = 28;
  const padY = 18;
  const usableW = chartWidth - padX * 2;
  const usableH = chartHeight - padY * 2;

  const areaPoints = safeSeries.map((p, i) => {
    const x =
      safeSeries.length === 1
        ? padX + usableW / 2
        : padX + (i / (safeSeries.length - 1)) * usableW;
    const y =
      maxCoins > 0
        ? padY + usableH - (p.coinsVolume / maxCoins) * usableH
        : padY + usableH;
    return { x, y, point: p };
  });

  const linePath = areaPoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    areaPoints.length > 0
      ? `${linePath} L ${areaPoints[areaPoints.length - 1].x.toFixed(1)} ${(
          padY + usableH
        ).toFixed(1)} L ${areaPoints[0].x.toFixed(1)} ${(padY + usableH).toFixed(1)} Z`
      : '';

  const hovered = hoveredIdx !== null ? safeSeries[hoveredIdx] : null;

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left 8 cols: Revenue Bar Chart (Daily / Weekly / Monthly) */}
      <div className="rounded-xl border border-white/[0.08] bg-[#13151C] p-5 xl:col-span-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-400">
              Revenue Analytics ({period === 'daily' ? 'Last 7 Days' : period === 'weekly' ? 'Last 6 Weeks' : 'Last 6 Months'})
            </p>
            <div className="mt-1 flex items-baseline gap-3">
              <h3 className="font-mono text-2xl font-bold text-white tabular-nums">
                ${totalRevenueUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </h3>
              <span className="text-xs font-semibold text-emerald-400 tabular-nums">
                {formatMillionLabel(totalVolumeCoins)} Coins Volume
              </span>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-white/10 bg-[#0D0F14] p-1">
            {(['daily', 'weekly', 'monthly'] as RevenuePeriod[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => onChangePeriod(tab)}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  period === tab
                    ? 'bg-[#F5CF74] text-[#140F04]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Tooltip Strip */}
        <div className="mt-3 flex min-h-[24px] items-center justify-between text-xs text-slate-400">
          {hovered ? (
            <span className="font-mono text-amber-300 tabular-nums">
              {hovered.label}: ${hovered.usdEstimate.toLocaleString()} · {formatMillionLabel(hovered.coinsVolume)} Coins · {hovered.transactions} tx
            </span>
          ) : (
            <span>Hover bars to inspect period revenue breakdown</span>
          )}
          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
            Peak ${maxUsd.toLocaleString()}
          </span>
        </div>

        {/* Clean SVG Bar Chart */}
        <div className="mt-2 h-52 w-full">
          <div className="flex h-full items-end gap-2 sm:gap-3">
            {safeSeries.map((pt, idx) => {
              const pct =
                maxUsd > 0 && pt.usdEstimate > 0
                  ? Math.max(8, Math.round((pt.usdEstimate / maxUsd) * 100))
                  : 0;
              const isHovered = hoveredIdx === idx;
              const isCurrent = idx === safeSeries.length - 1;
              return (
                <div
                  key={pt.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                >
                  <span className="font-mono text-[10px] font-semibold text-slate-300 tabular-nums">
                    {pt.usdEstimate > 0 ? `$${pt.usdEstimate >= 1000 ? `${(pt.usdEstimate / 1000).toFixed(1)}k` : pt.usdEstimate}` : '$0'}
                  </span>
                  <div className="relative flex h-36 w-full max-w-[44px] items-end rounded-t-lg bg-white/[0.03] p-0.5">
                    {pct > 0 && (
                      <div
                        style={{ height: `${pct}%` }}
                        className={`w-full rounded-t-md transition-all duration-200 ${
                          isCurrent || isHovered
                            ? 'bg-gradient-to-t from-[#D4A037] to-[#F5CF74]'
                            : 'bg-gradient-to-t from-emerald-600/80 to-emerald-400/90'
                        }`}
                      />
                    )}
                  </div>
                  <span className="whitespace-nowrap font-mono text-[11px] text-slate-400">
                    {pt.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right 4 cols: Coin Flow Trend + Live Capacity */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#13151C] p-5 xl:col-span-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-400">Coin Velocity Trend</p>
              <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
                {formatMillionLabel(totalVolumeCoins)}
              </p>
            </div>
            <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-400">
              Live Sync
            </span>
          </div>

          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="mt-4 h-32 w-full overflow-visible"
            role="img"
            aria-label="Coin flow trend"
          >
            <defs>
              <linearGradient id="aurevoCoinAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#16A34A" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#16A34A" stopOpacity="0" />
              </linearGradient>
            </defs>
            <line
              x1={padX}
              y1={padY + usableH}
              x2={chartWidth - padX}
              y2={padY + usableH}
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="1"
            />
            {areaPath && <path d={areaPath} fill="url(#aurevoCoinAreaGrad)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#34D399"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {areaPoints.map((pt, i) => (
              <circle
                key={i}
                cx={pt.x}
                cy={pt.y}
                r="4.5"
                fill="#0B0C10"
                stroke="#F5CF74"
                strokeWidth="2.5"
              />
            ))}
          </svg>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-3.5">
          <div>
            <p className="text-[11px] text-slate-400">Active Hosts</p>
            <p className="mt-0.5 font-mono text-lg font-bold text-[#F5CF74] tabular-nums">
              {activeHostsCount}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Online Users</p>
            <p className="mt-0.5 font-mono text-lg font-bold text-emerald-400 tabular-nums">
              {onlineUsersCount}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
