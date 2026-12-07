'use client'

import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts'
import type { RevenuePoint, ActivityEntry, ProjectStats } from '@/actions/analytics'

// ── Currency formatter ────────────────────────────────────────────────────────
function fmtCurrency(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency', currency, maximumFractionDigits: 0,
    }).format(amount)
  } catch {
    return `${currency} ${amount.toLocaleString()}`
  }
}

// ── Activity label ────────────────────────────────────────────────────────────
function activityLabel(entry: ActivityEntry): string {
  const name = (entry.meta?.name as string) ?? (entry.meta?.title as string) ?? ''
  const entityMap: Record<string, string> = {
    project: 'Project',
    invoice: 'Invoice',
    file:    'File',
    client:  'Client',
  }
  const actionMap: Record<string, string> = {
    created:  'created',
    updated:  'updated',
    deleted:  'deleted',
    paid:     'paid',
    uploaded: 'uploaded',
  }
  const entity = entityMap[entry.entity_type] ?? entry.entity_type
  const action = actionMap[entry.action] ?? entry.action
  return name ? `${entity} "${name}" ${action}` : `${entity} ${action}`
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins  = Math.floor(diff / 60_000)
  const hours = Math.floor(diff / 3_600_000)
  const days  = Math.floor(diff / 86_400_000)
  if (mins < 1)   return 'just now'
  if (mins < 60)  return `${mins}m ago`
  if (hours < 24) return `${hours}h ago`
  return `${days}d ago`
}

// ── Action icon ───────────────────────────────────────────────────────────────
function actionIcon(action: string): string {
  const map: Record<string, string> = {
    created:  '✦',
    updated:  '✎',
    deleted:  '✕',
    paid:     '✓',
    uploaded: '↑',
  }
  return map[action] ?? '•'
}

function actionColor(action: string): string {
  const map: Record<string, string> = {
    created:  'var(--cyan)',
    updated:  'var(--blue)',
    deleted:  'var(--red)',
    paid:     'var(--green)',
    uploaded: 'var(--amber)',
  }
  return map[action] ?? 'var(--muted)'
}

// ── Donut chart colours ───────────────────────────────────────────────────────
const DONUT_COLORS: Record<string, string> = {
  todo:     '#7a8394',
  progress: '#4e8df0',
  review:   '#f5a623',
  done:     '#52d68a',
}

// ── Line chart colours cycling list ──────────────────────────────────────────
const LINE_COLORS = ['#00d4aa', '#4e8df0', '#f5a623', '#a78bfa', '#52d68a', '#e05c5c']

interface Props {
  revenuePerCurrency: Record<string, RevenuePoint[]>
  projectStats: ProjectStats
  recentActivity: ActivityEntry[]
}

// ── Custom tooltip for revenue chart ─────────────────────────────────────────
function RevenueTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: 'var(--bg3)', border: '1px solid var(--border2)',
      borderRadius: 'var(--r)', padding: '10px 14px', fontSize: 12.5,
    }}>
      <div style={{ color: 'var(--muted)', marginBottom: 6 }}>{label}</div>
      {payload.map((p: any) => (
        <div key={p.name} style={{ color: p.stroke, fontWeight: 600 }}>
          {fmtCurrency(p.value, p.name)}
        </div>
      ))}
    </div>
  )
}

export function DashboardAnalytics({ revenuePerCurrency, projectStats, recentActivity }: Props) {
  const currencies = Object.keys(revenuePerCurrency)

  // Build merged chart data: [{ month: 'Jan', USD: 500, EUR: 0 }, ...]
  const firstCurPoints = currencies.length > 0 ? revenuePerCurrency[currencies[0]] : []
  const chartData = firstCurPoints.map(pt => {
    const row: Record<string, any> = { month: pt.month }
    for (const cur of currencies) {
      const match = revenuePerCurrency[cur].find(x => x.month === pt.month)
      row[cur] = match?.amount ?? 0
    }
    return row
  })

  // Donut data
  const donutData = [
    { name: 'Todo',        value: projectStats.todo,     key: 'todo'     },
    { name: 'In Progress', value: projectStats.progress, key: 'progress' },
    { name: 'In Review',   value: projectStats.review,   key: 'review'   },
    { name: 'Done',        value: projectStats.done,     key: 'done'     },
  ].filter(d => d.value > 0)

  const hasAnyRevenue = chartData.some(row =>
    currencies.some(cur => (row[cur] as number) > 0)
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* ── Top row: Revenue chart + Project donut ─────────────────────────── */}
      <div className="analytics-top-row" style={{
        display: 'grid',
        gridTemplateColumns: '1fr 280px',
        gap: 16,
      }}>
        {/* Revenue chart */}
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--r2)', padding: '20px 24px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>Revenue</div>
              <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>Last 6 months · paid invoices</div>
            </div>
            {/* Currency legend pills */}
            <div style={{ display: 'flex', gap: 8 }}>
              {currencies.map((cur, i) => (
                <div key={cur} style={{
                  fontSize: 11, fontWeight: 600,
                  color: LINE_COLORS[i % LINE_COLORS.length],
                  background: 'var(--bg3)',
                  border: `1px solid ${LINE_COLORS[i % LINE_COLORS.length]}40`,
                  borderRadius: 20, padding: '2px 8px',
                }}>
                  {cur}
                </div>
              ))}
            </div>
          </div>

          {!hasAnyRevenue ? (
            <div style={{
              height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexDirection: 'column', gap: 8,
            }}>
              <div style={{ fontSize: 28, color: 'var(--muted2)' }}>◎</div>
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>No paid invoices yet</div>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chartData} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: 'var(--muted2)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--muted2)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v)}
                />
                <Tooltip content={<RevenueTooltip />} cursor={{ stroke: 'var(--border2)' }} />
                {currencies.map((cur, i) => (
                  <Line
                    key={cur}
                    type="monotone"
                    dataKey={cur}
                    name={cur}
                    stroke={LINE_COLORS[i % LINE_COLORS.length]}
                    strokeWidth={2.5}
                    dot={{ fill: LINE_COLORS[i % LINE_COLORS.length], strokeWidth: 0, r: 3 }}
                    activeDot={{ r: 5, strokeWidth: 0 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Project status donut */}
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--r2)', padding: '20px 24px',
        }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>Projects</div>
          <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 16 }}>
            {projectStats.total} total
          </div>

          {projectStats.total === 0 ? (
            <div style={{
              height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexDirection: 'column', gap: 8,
            }}>
              <div style={{ fontSize: 28, color: 'var(--muted2)' }}>◎</div>
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>No projects yet</div>
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={140}>
                <PieChart>
                  <Pie
                    data={donutData}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={62}
                    paddingAngle={2}
                    dataKey="value"
                    stroke="none"
                  >
                    {donutData.map(entry => (
                      <Cell key={entry.key} fill={DONUT_COLORS[entry.key]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              {/* Legend */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                {donutData.map(entry => (
                  <div key={entry.key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: DONUT_COLORS[entry.key], flexShrink: 0 }} />
                    <span style={{ color: 'var(--muted)', flex: 1 }}>{entry.name}</span>
                    <span style={{ color: 'var(--text)', fontWeight: 600 }}>{entry.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Activity feed ────────────────────────────────────────────────────── */}
      <div style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 'var(--r2)', overflow: 'hidden',
      }}>
        <div style={{
          padding: '14px 20px',
          borderBottom: '1px solid var(--border)',
          fontSize: 14, fontWeight: 600, color: 'var(--text)',
        }}>
          Recent Activity
        </div>

        {recentActivity.length === 0 ? (
          <div style={{
            padding: 32, textAlign: 'center',
            fontSize: 13.5, color: 'var(--muted)',
          }}>
            No activity yet — start by adding a client.
          </div>
        ) : (
          <div>
            {recentActivity.map((entry, i) => (
              <div
                key={entry.id}
                style={{
                  display: 'flex', alignItems: 'flex-start', gap: 12,
                  padding: '12px 20px',
                  borderBottom: i < recentActivity.length - 1 ? '1px solid var(--border)' : 'none',
                }}
              >
                {/* Icon */}
                <div style={{
                  width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
                  background: `${actionColor(entry.action)}20`,
                  border: `1px solid ${actionColor(entry.action)}40`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 11, color: actionColor(entry.action), fontWeight: 600,
                }}>
                  {actionIcon(entry.action)}
                </div>

                {/* Text */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 13.5, color: 'var(--text)',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {activityLabel(entry)}
                  </div>
                </div>

                {/* Time */}
                <div style={{ fontSize: 11.5, color: 'var(--muted2)', flexShrink: 0 }}>
                  {relativeTime(entry.created_at)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}