'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import Nav from '@/components/Nav'
import { supabase } from '@/lib/supabase'

interface Project {
  project_id: string
  total: number
  approved: number
  needs_review: number
}

type Tab = 'overview' | 'analytics'

export default function DashboardPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('overview')
  const [totalRFPs, setTotalRFPs] = useState(0)
  const [completedCount, setCompletedCount] = useState(0)
  const [inProgressCount, setInProgressCount] = useState(0)

  useEffect(() => { loadProjects() }, [])

  const loadProjects = async () => {
    const { data, error } = await supabase.from('rfp_questions').select('project_id, status')
    if (error || !data) { console.error('Dashboard load error:', error?.message); setLoading(false); return }

    const map: Record<string, { total: number; approved: number; needs_review: number }> = {}
    for (const row of data) {
      if (!map[row.project_id]) map[row.project_id] = { total: 0, approved: 0, needs_review: 0 }
      map[row.project_id].total++
      if (row.status === 'approved') map[row.project_id].approved++
      if (row.status === 'needs_review') map[row.project_id].needs_review++
    }

    const list: Project[] = Object.entries(map).map(([id, c]) => ({ project_id: id, ...c }))
    setProjects(list)
    setTotalRFPs(list.length)
    setCompletedCount(list.filter(p => p.approved === p.total && p.total > 0).length)
    setInProgressCount(list.filter(p => p.approved < p.total).length)
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Nav />
      <div className="flex flex-1">

        {/* Sidebar */}
        <aside className="w-52 shrink-0 bg-white border-r border-gray-100 min-h-full">
          <div className="p-4 space-y-1 pt-6">
            {[
              { label: 'Projects',       href: '/dashboard',       icon: <GridIcon /> },
              { label: 'Knowledge Base', href: '/knowledge-base',  icon: <BookIcon /> },
              { label: 'Templates',      href: '#',                icon: <FileIcon /> },
              { label: 'Analytics',      href: '#',                icon: <ChartIcon /> },
            ].map(({ label, href, icon }) => (
              <Link key={label} href={href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors
                  ${label === 'Projects' ? 'bg-blue-50 text-blue-600' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'}`}>
                <span className="w-4 h-4">{icon}</span>
                {label}
              </Link>
            ))}
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 px-8 py-6 max-w-5xl">

          {/* Tab bar */}
          <div className="flex items-center gap-6 mb-6 border-b border-gray-200 pb-0">
            {(['overview', 'analytics'] as Tab[]).map(t => (
              <button key={t} onClick={() => setTab(t)}
                className={`pb-3 text-sm font-semibold capitalize border-b-2 transition-colors -mb-px
                  ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-400 hover:text-gray-600'}`}>
                {t}
              </button>
            ))}
            <span className="ml-auto text-xs text-blue-600 font-semibold bg-blue-50 px-3 py-1 rounded-full">Know all</span>
          </div>

          {tab === 'overview' && (
            <>
              {/* Completion banner */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-6">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold text-gray-700">Completion</span>
                  <span className="text-xs text-gray-400">{loading ? '...' : `${completedCount} / ${totalRFPs}`}</span>
                </div>
                <div className="flex gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 inline-block" />
                    <span className="text-gray-600">In Progress</span>
                    <span className="font-bold text-gray-800">{loading ? '...' : inProgressCount}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />
                    <span className="text-gray-600">Completed</span>
                    <span className="font-bold text-gray-800">{loading ? '...' : completedCount}</span>
                  </div>
                </div>
              </div>

              {/* Recent Activity */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                  <h2 className="font-semibold text-gray-800 text-sm">Recent Activity</h2>
                  <div className="flex gap-4 text-xs text-gray-400">
                    <span>In Progress</span>
                    <span>Completed</span>
                    <span>Completed</span>
                  </div>
                </div>

                {loading ? (
                  <div className="p-8 text-center text-gray-400 text-sm">Loading projects...</div>
                ) : projects.length === 0 ? (
                  <div className="p-12 text-center">
                    <p className="text-gray-500 text-sm font-medium">No projects yet.</p>
                    <Link href="/" className="mt-3 inline-block bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-semibold hover:bg-blue-700 transition">
                      Start New RFP
                    </Link>
                  </div>
                ) : (
                  <ul className="divide-y divide-gray-50">
                    {projects.map((p) => {
                      const pct = p.total > 0 ? Math.round((p.approved / p.total) * 100) : 0
                      const isComplete = pct === 100
                      return (
                        <li key={p.project_id} className="px-6 py-4 flex items-center gap-4 hover:bg-gray-50 transition">
                          {/* Mini bar chart */}
                          <div className="flex items-end gap-0.5 h-8 shrink-0">
                            {[0.4, 0.7, 0.5, 0.9, 0.6, 1.0, 0.8].map((h, i) => (
                              <div key={i} className={`w-1.5 rounded-sm ${isComplete ? 'bg-blue-400' : 'bg-yellow-400'}`}
                                style={{ height: `${h * 100}%` }} />
                            ))}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-gray-800 text-sm truncate">{p.project_id}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <div className="flex-1 bg-gray-100 rounded-full h-1.5">
                                <div className={`h-1.5 rounded-full transition-all ${isComplete ? 'bg-blue-500' : 'bg-yellow-400'}`}
                                  style={{ width: `${pct}%` }} />
                              </div>
                              <span className="text-xs text-gray-400 shrink-0">{p.approved}/{p.total}</span>
                            </div>
                          </div>
                          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full shrink-0
                            ${isComplete ? 'bg-blue-50 text-blue-600' : 'bg-yellow-50 text-yellow-600'}`}>
                            {isComplete ? 'Completed' : 'In Progress'}
                          </span>
                          <Link href={`/review?projectId=${encodeURIComponent(p.project_id)}`}
                            className="text-xs text-blue-600 hover:underline font-medium shrink-0">
                            Review →
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </>
          )}

          {tab === 'analytics' && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
              <p className="text-gray-400 text-sm">Analytics coming soon.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

/* Small inline SVG icon components */
function GridIcon() {
  return <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
  </svg>
}
function BookIcon() {
  return <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
  </svg>
}
function FileIcon() {
  return <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
}
function ChartIcon() {
  return <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
  </svg>
}
