/* Theme-aware chart wrappers built on Recharts. */
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useTheme } from '../context/ThemeContext'
import { CHART_PALETTE } from '../utils/format'

function useTooltipStyle() {
  const { chart } = useTheme()
  return {
    contentStyle: { background: chart.tooltipBg, border: `1px solid ${chart.tooltipBorder}`, color: chart.text, fontSize: 12 },
    labelStyle: { color: chart.text, fontWeight: 600 },
    itemStyle: { color: chart.text },
    cursor: { fill: chart.grid, opacity: 0.4 },
  }
}

export function TrendChart({ data, height = 260 }) {
  const { chart } = useTheme()
  const tip = useTooltipStyle()
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="gSub" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.45} />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gRes" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
            <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={chart.grid} strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="month" tick={{ fill: chart.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
        <YAxis allowDecimals={false} tick={{ fill: chart.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
        <Tooltip {...tip} cursor={{ stroke: chart.grid }} />
        <Legend wrapperStyle={{ fontSize: 12, color: chart.axis }} />
        <Area type="monotone" dataKey="submitted" name="Submitted" stroke="#3b82f6" strokeWidth={2.5} fill="url(#gSub)" />
        <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#10b981" strokeWidth={2.5} fill="url(#gRes)" />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function SimpleBarChart({ data, dataKey = 'count', nameKey = 'name', colors, height = 260, horizontal = false }) {
  const { chart } = useTheme()
  const tip = useTooltipStyle()
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        layout={horizontal ? 'vertical' : 'horizontal'}
        margin={{ top: 10, right: 16, left: horizontal ? 30 : -20, bottom: 0 }}
      >
        <CartesianGrid stroke={chart.grid} strokeDasharray="3 3" horizontal={!horizontal} vertical={horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" allowDecimals={false} tick={{ fill: chart.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey={nameKey} width={120} tick={{ fill: chart.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
          </>
        ) : (
          <>
            <XAxis dataKey={nameKey} tick={{ fill: chart.axis, fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
            <YAxis allowDecimals={false} tick={{ fill: chart.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
          </>
        )}
        <Tooltip {...tip} />
        <Bar dataKey={dataKey} radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]} maxBarSize={42}>
          {data.map((d, i) => (
            <Cell key={d[nameKey]} fill={colors ? colors[d[nameKey]] || CHART_PALETTE[i % 8] : CHART_PALETTE[i % 8]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function GroupedBarChart({ data, bars, nameKey = 'name', height = 280 }) {
  const { chart } = useTheme()
  const tip = useTooltipStyle()
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <CartesianGrid stroke={chart.grid} strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey={nameKey} tick={{ fill: chart.axis, fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
        <YAxis allowDecimals={false} tick={{ fill: chart.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
        <Tooltip {...tip} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {bars.map((b) => (
          <Bar key={b.key} dataKey={b.key} name={b.name} fill={b.color} radius={[6, 6, 0, 0]} maxBarSize={36} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

export function DonutChart({ data, colors, height = 260 }) {
  const { chart } = useTheme()
  const tip = useTooltipStyle()
  const filtered = data.filter((d) => d.count > 0)
  const total = filtered.reduce((s, d) => s + d.count, 0)
  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={filtered} dataKey="count" nameKey="name" innerRadius="58%" outerRadius="82%" paddingAngle={3} stroke="none">
            {filtered.map((d, i) => (
              <Cell key={d.name} fill={colors?.[d.name] || CHART_PALETTE[i % 8]} />
            ))}
          </Pie>
          <Tooltip {...tip} />
          <Legend wrapperStyle={{ fontSize: 12, color: chart.axis }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-x-0 top-[38%] text-center">
        <p className="font-display text-2xl font-bold">{total}</p>
        <p className="text-[11px] text-muted">total</p>
      </div>
    </div>
  )
}
