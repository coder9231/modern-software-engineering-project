'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ReportComparison } from '@se-lab/core/quality';
import styles from './counter-report.module.css';

const versions = [
  { key: 'before', label: '基准报告', color: 'var(--chart-sage)' },
  { key: 'after', label: '新版本报告', color: 'var(--chart-blue)' },
] as const;

const measures = [
  { key: 'code', label: '代码行' },
  { key: 'comment', label: '注释行' },
  { key: 'blank', label: '空白行' },
] as const;

export default function ComparisonChart({ comparison }: { comparison: ReportComparison }) {
  const data = measures.map(({ key, label }) => ({
    label,
    before: comparison.before.totals[key],
    after: comparison.after.totals[key],
  }));
  return (
    <figure className={styles.chart} aria-label="两次统计的行数对比">
      <figcaption>两次统计的行数对比</figcaption>
      <div className={styles.legend}>
        {versions.map(({ key, label, color }) => (
          <span key={key}>
            <i style={{ background: color }} />
            {label}
          </span>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={184}>
        <BarChart data={data} accessibilityLayer margin={{ top: 16, bottom: 0, right: 8, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border-subtle)" />
          <XAxis
            dataKey="label"
            tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            width="auto"
            allowDecimals={false}
            tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={{ fill: 'var(--surface-panel)' }}
            contentStyle={{
              backgroundColor: 'var(--surface-elevated)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 8,
              color: 'var(--text-primary)',
            }}
            itemStyle={{ color: 'var(--text-primary)' }}
          />
          {versions.map(({ key, label, color }) => (
            <Bar
              key={key}
              dataKey={key}
              name={label}
              fill={color}
              maxBarSize={36}
              radius={[3, 3, 0, 0]}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}
