import { MAJORITY_THRESHOLD_PCT, type PoolShare } from "./lib/concentration";

interface Props {
  bars: PoolShare[];
  majorityNames: ReadonlySet<string>;
  label: string;
}

const ROW = 32;
const LABEL_W = 116;
const VALUE_W = 96;
const PLOT_W = 280;
const PAD_TOP = 22;
const WIDTH = LABEL_W + PLOT_W + VALUE_W;

/** Plain SVG horizontal bars. The scale always runs 0 to 100% so the 50% line is honest. */
export function BarChart({ bars, majorityNames, label }: Props) {
  const height = PAD_TOP + bars.length * ROW + 6;
  const x = (pct: number) => LABEL_W + (pct / 100) * PLOT_W;
  return (
    <svg
      className="chart"
      viewBox={`0 0 ${WIDTH} ${height}`}
      role="img"
      aria-label={label}
      preserveAspectRatio="xMinYMin meet"
    >
      {[0, 25, 50, 75, 100].map((tick) => (
        <g key={tick}>
          <line
            x1={x(tick)}
            x2={x(tick)}
            y1={PAD_TOP - 6}
            y2={height - 4}
            className={tick === MAJORITY_THRESHOLD_PCT ? "threshold-line" : "grid-line"}
          />
          <text x={x(tick)} y={12} textAnchor="middle" className={tick === MAJORITY_THRESHOLD_PCT ? "tick tick-threshold" : "tick"}>
            {tick}%
          </text>
        </g>
      ))}
      {bars.map((bar, index) => {
        const y = PAD_TOP + index * ROW;
        const inMajority = majorityNames.has(bar.name);
        const over = bar.sharePct > MAJORITY_THRESHOLD_PCT;
        const cls = over ? "bar bar-over" : inMajority ? "bar bar-majority" : "bar bar-rest";
        return (
          <g key={bar.name}>
            <text x={LABEL_W - 10} y={y + 15} textAnchor="end" className="bar-label">
              {bar.name.length > 15 ? `${bar.name.slice(0, 14)}…` : bar.name}
            </text>
            <rect x={LABEL_W} y={y + 4} width={Math.max(2, (bar.sharePct / 100) * PLOT_W)} height={ROW - 12} rx={3} className={cls} />
            <text x={LABEL_W + PLOT_W + 10} y={y + 15} className="bar-value">
              {bar.sharePct.toFixed(1)}% · {bar.blocks}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
