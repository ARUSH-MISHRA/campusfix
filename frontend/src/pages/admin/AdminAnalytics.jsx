import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, CalendarRange, Download, FileSpreadsheet, FileText } from 'lucide-react'
import api, { downloadFile, errorMessage } from '../../api/client'
import { useToast } from '../../context/ToastContext'
import { DonutChart, GroupedBarChart, SimpleBarChart } from '../../components/Charts'
import { EmptyState, ErrorState, PageHeader, PageLoader, PriorityBadge, SectionTitle, Spinner, StatCard, StatusBadge } from '../../components/ui'
import { CATEGORY_META, PRIORITY_COLORS, formatDate, formatHours } from '../../utils/format'

const categoryColors = Object.fromEntries(Object.entries(CATEGORY_META).map(([k, v]) => [k, v.color]))
const short = (name) => name.split(' ')[0].replace('&', '')

export default function AdminAnalytics() {
  const toast = useToast()
  const [departments, setDepartments] = useState(null)
  const [months, setMonths] = useState([])
  const [selected, setSelected] = useState('')
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')
  const [downloading, setDownloading] = useState('')

  const load = useCallback(() => {
    setError('')
    Promise.all([api.get('/api/admin/departments'), api.get('/api/admin/reports/months')])
      .then(([d, m]) => {
        setDepartments(d.data)
        setMonths(m.data)
        if (m.data.length) setSelected((s) => s || `${m.data[0].year}-${m.data[0].month}`)
      })
      .catch((e) => setError(errorMessage(e)))
  }, [])

  useEffect(load, [load])

  useEffect(() => {
    if (!selected) return
    const [year, month] = selected.split('-')
    setReport(null)
    api
      .get('/api/admin/reports/monthly', { params: { year, month } })
      .then(({ data }) => setReport(data))
      .catch((e) => toast.error(errorMessage(e)))
  }, [selected, toast])

  const download = async (type) => {
    const [year, month] = selected.split('-')
    setDownloading(type)
    try {
      await downloadFile(
        `/api/admin/reports/monthly/${type}?year=${year}&month=${month}`,
        `campusfix-report-${year}-${String(month).padStart(2, '0')}.${type}`,
      )
      toast.success(`${type.toUpperCase()} report downloaded`)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setDownloading('')
    }
  }

  if (error) return <ErrorState message={error} onRetry={load} />
  if (!departments) return <PageLoader label="Loading analytics..." />

  const deptChart = departments.map((d) => ({ name: short(d.name), Total: d.total, Resolved: d.resolved, Pending: d.pending }))
  const timeChart = departments.filter((d) => d.avg_resolution_hours !== null).map((d) => ({ name: short(d.name), count: d.avg_resolution_hours }))

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics & reports" subtitle="Department-wise performance and monthly complaint reports" />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <SectionTitle icon={Building2} title="Department workload" />
          <GroupedBarChart
            data={deptChart}
            bars={[
              { key: 'Resolved', name: 'Resolved', color: '#10b981' },
              { key: 'Pending', name: 'Pending', color: '#f59e0b' },
            ]}
          />
        </div>
        <div className="card p-5">
          <SectionTitle title="Average resolution time (hours)" />
          {timeChart.length ? <SimpleBarChart data={timeChart} height={280} /> : <EmptyState title="No resolved complaints yet" />}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="p-5 pb-3">
          <SectionTitle title="Department-wise analytics" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="border-y border-line bg-surface2/60">
              <tr>
                {['Department', 'Assigned', 'Resolved', 'Pending', 'Overdue', 'Resolution rate', 'Avg. time', 'Rating'].map((h) => (
                  <th key={h} className="table-head">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {departments.map((d) => (
                <tr key={d.id}>
                  <td className="table-cell">
                    <p className="font-medium">{d.name}</p>
                    <p className="text-xs text-muted">{d.categories.join(', ')}</p>
                  </td>
                  <td className="table-cell">{d.total}</td>
                  <td className="table-cell text-emerald-500">{d.resolved}</td>
                  <td className="table-cell text-amber-500">{d.pending}</td>
                  <td className={`table-cell ${d.overdue ? 'font-semibold text-rose-500' : 'text-muted'}`}>{d.overdue}</td>
                  <td className="table-cell">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-20 overflow-hidden rounded-full bg-surface2">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${d.resolution_rate}%` }} />
                      </div>
                      <span className="text-xs">{d.resolution_rate}%</span>
                    </div>
                  </td>
                  <td className="table-cell text-muted">{formatHours(d.avg_resolution_hours)}</td>
                  <td className="table-cell">{d.avg_rating ? `${d.avg_rating} ★` : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Monthly report */}
      <div className="card p-5">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <CalendarRange size={18} className="text-blue-500" /> Monthly complaint report
          </h2>
          <div className="flex flex-wrap gap-2">
            <select className="input w-44" value={selected} onChange={(e) => setSelected(e.target.value)}>
              {months.map((m) => (
                <option key={`${m.year}-${m.month}`} value={`${m.year}-${m.month}`}>{m.label}</option>
              ))}
            </select>
            <button className="btn-primary" onClick={() => download('pdf')} disabled={!selected || downloading === 'pdf'}>
              {downloading === 'pdf' ? <Spinner /> : <FileText size={16} />} PDF
            </button>
            <button className="btn-secondary" onClick={() => download('csv')} disabled={!selected || downloading === 'csv'}>
              {downloading === 'csv' ? <Spinner /> : <FileSpreadsheet size={16} />} CSV
            </button>
          </div>
        </div>

        {!months.length && <EmptyState icon={Download} title="No data yet" message="Reports appear once complaints are submitted." />}
        {selected && !report && <PageLoader />}
        {report && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              <StatCard label="Submitted" value={report.summary.total} tone="blue" />
              <StatCard label="Resolved" value={report.summary.resolved} tone="emerald" />
              <StatCard label="Pending" value={report.summary.pending} tone="amber" />
              <StatCard label="Critical" value={report.summary.critical} tone="rose" />
              <StatCard label="Avg. resolution" value={formatHours(report.summary.avg_resolution_hours)} tone="indigo" />
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <div>
                <p className="label">By category</p>
                {report.by_category.length ? <SimpleBarChart data={report.by_category} colors={categoryColors} horizontal height={240} /> : <p className="text-sm text-muted">No data</p>}
              </div>
              <div>
                <p className="label">By priority</p>
                <DonutChart data={report.by_priority} colors={PRIORITY_COLORS} height={240} />
              </div>
            </div>
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[720px]">
                <thead className="bg-surface2/60">
                  <tr>
                    {['Tracking ID', 'Title', 'Category', 'Priority', 'Status', 'Reported'].map((h) => (
                      <th key={h} className="table-head">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {report.complaints.map((c) => (
                    <tr key={c.id}>
                      <td className="table-cell font-mono text-xs">
                        <Link to={`/admin/complaints/${c.id}`} className="text-blue-500 hover:underline">{c.tracking_id}</Link>
                      </td>
                      <td className="table-cell">{c.title}</td>
                      <td className="table-cell text-xs">{c.category}</td>
                      <td className="table-cell"><PriorityBadge priority={c.priority} /></td>
                      <td className="table-cell"><StatusBadge status={c.status} /></td>
                      <td className="table-cell text-xs text-muted">{formatDate(c.created_at, false)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
