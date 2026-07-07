'use client'
import { useEffect, useState, Suspense } from 'react'
import { supabase } from '@/lib/supabase'
import { useSearchParams, useRouter } from 'next/navigation'
import Nav from '@/components/Nav'

type Status = 'pending' | 'approved' | 'needs_review'

interface Question {
  id: string
  project_id: string
  question: string
  ai_answer: string
  final_answer: string | null
  status: Status
}

function ReviewContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const projectId = searchParams.get('projectId') || ''

  const [questions, setQuestions] = useState<Question[]>([])
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<string | null>(null)
  const [fetchError, setFetchError] = useState('')

  useEffect(() => { if (projectId) fetchQuestions() }, [projectId])

  const fetchQuestions = async () => {
    console.log('[review] Fetching questions for project:', projectId)
    setLoading(true)
    const { data, error } = await supabase
      .from('rfp_questions')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: true })

    if (error) {
      console.error('[review] DB error:', error.message)
      setFetchError('Failed to load questions: ' + error.message)
    } else {
      console.log('[review] Loaded', data?.length, 'questions')
      setQuestions(data || [])
      const init: Record<string, string> = {}
      for (const q of data || []) init[q.id] = q.final_answer || q.ai_answer
      setEdits(init)
    }
    setLoading(false)
  }

  const updateStatus = async (id: string, status: Status) => {
    setSaving(id)
    const finalAnswer = edits[id] ?? questions.find(q => q.id === id)?.ai_answer ?? ''
    const { error } = await supabase
      .from('rfp_questions')
      .update({ status, final_answer: finalAnswer })
      .eq('id', id)
    if (error) console.error('[review] Update error:', error.message)
    else setQuestions(prev => prev.map(q => q.id === id ? { ...q, status, final_answer: finalAnswer } : q))
    setSaving(null)
  }

  const handleExport = async () => {
    const response = await fetch(`/api/export?projectId=${encodeURIComponent(projectId)}`)
    if (!response.ok) { alert('Export failed. Please approve at least one answer first.'); return }
    const blob = await response.blob()
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${projectId}_completed.xlsx`
    a.click()
    window.URL.revokeObjectURL(url)
    router.push(`/export-success?projectId=${encodeURIComponent(projectId)}`)
  }

  const approved = questions.filter(q => q.status === 'approved').length
  const total = questions.length

  const statusStyle: Record<Status, { dot: string; badge: string; text: string }> = {
    pending:      { dot: 'bg-gray-400',   badge: 'bg-gray-100',   text: 'text-gray-500'  },
    approved:     { dot: 'bg-green-500',  badge: 'bg-green-100',  text: 'text-green-700' },
    needs_review: { dot: 'bg-yellow-500', badge: 'bg-yellow-100', text: 'text-yellow-700'},
  }
  const statusLabel: Record<Status, string> = { pending: 'Pending', approved: 'Approved', needs_review: 'Needs Review' }

  if (!projectId) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Nav />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <p className="text-gray-500 font-medium">No project selected.</p>
            <a href="/" className="mt-3 inline-block text-blue-600 hover:underline text-sm">Go back home</a>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Nav />
      <div className="max-w-4xl mx-auto w-full px-6 py-8 space-y-5">

        {/* Header bar — matches mockup: "45/100 Questions Completed" + Export button */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-extrabold text-gray-900">
              {loading ? '...' : `${approved}/${total} Questions Completed`}
            </h1>
            <p className="text-xs text-gray-400 mt-0.5 font-mono">{projectId}</p>
          </div>
          <button
            onClick={handleExport}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2 rounded-xl text-sm transition-colors shadow-sm"
          >
            Export to Excel
          </button>
        </div>

        {/* Progress bar */}
        {total > 0 && (
          <div className="w-full bg-gray-200 rounded-full h-1.5">
            <div className="bg-blue-500 h-1.5 rounded-full transition-all duration-500"
              style={{ width: `${(approved / total) * 100}%` }} />
          </div>
        )}

        {/* Error */}
        {fetchError && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">{fetchError}</div>
        )}

        {/* Loading */}
        {loading && (
          <div className="text-center py-16 text-gray-400 text-sm">Loading questions...</div>
        )}

        {/* Empty */}
        {!loading && questions.length === 0 && !fetchError && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
            <p className="text-gray-500 font-medium">No questions found for this project.</p>
            <a href="/" className="mt-3 inline-block text-blue-600 hover:underline text-sm">Upload an RFP</a>
          </div>
        )}

        {/* Question cards */}
        {!loading && questions.map((q) => {
          const s = statusStyle[q.status] ?? statusStyle.pending
          const isSaving = saving === q.id

          return (
            <div key={q.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              {/* Card header */}
              <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${s.dot}`} />
                  <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${s.badge} ${s.text}`}>
                    {statusLabel[q.status]}
                  </span>
                </div>
                {isSaving && <span className="text-xs text-gray-400 italic">Saving...</span>}
              </div>

              <div className="p-5 space-y-4">
                {/* Question */}
                <p className="font-semibold text-gray-900 text-sm leading-relaxed">{q.question}</p>

                {/* AI answer — editable, yellow bg */}
                <textarea
                  value={edits[q.id] ?? q.ai_answer}
                  onChange={(e) => setEdits(prev => ({ ...prev, [q.id]: e.target.value }))}
                  rows={4}
                  className="w-full px-4 py-3 bg-yellow-50 border border-yellow-200 rounded-xl text-sm text-gray-800 resize-y focus:outline-none focus:ring-2 focus:ring-yellow-300"
                />

                {/* Citation box — blue bg matching mockup */}
                <div className="bg-blue-600 rounded-xl px-4 py-3">
                  <p className="text-xs font-semibold text-blue-200 uppercase tracking-wide mb-1">Source Reference</p>
                  <p className="text-sm text-white/90">
                    A <span className="font-semibold text-white">related</span> excerpt has been sourced and drawn from this response.
                    Edit the answer above and approve when ready.
                  </p>
                </div>

                {/* Action buttons — Green Approve, Blue Edit, Yellow Needs Review */}
                <div className="flex gap-2 justify-end">
                  <button onClick={() => updateStatus(q.id, 'approved')} disabled={isSaving}
                    className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 shadow-sm">
                    Approve
                  </button>
                  <button onClick={() => updateStatus(q.id, 'pending')} disabled={isSaving}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50">
                    Edit
                  </button>
                  <button onClick={() => updateStatus(q.id, 'needs_review')} disabled={isSaving}
                    className="px-4 py-2 bg-yellow-400 hover:bg-yellow-500 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50">
                    Needs Review
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function ReviewPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-400 text-sm">Loading Dashboard...</p>
      </div>
    }>
      <ReviewContent />
    </Suspense>
  )
}
