'use client'
import { useEffect, useState, useRef } from 'react'
import Nav from '@/components/Nav'
import { supabase } from '@/lib/supabase'

interface Doc {
  id: string
  file_name: string
  project_id: string
  created_at: string
  content: string
}

export default function KnowledgeBasePage() {
  const [docs, setDocs] = useState<Doc[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState('')
  const [projectId, setProjectId] = useState('')
  const [showUploadForm, setShowUploadForm] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => { loadDocs() }, [])

  const loadDocs = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('documents')
      .select('id, file_name, project_id, created_at, content')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Knowledge base load error:', error.message)
    } else {
      const seen = new Set<string>()
      const unique = (data || []).filter((d) => {
        const key = `${d.project_id}::${d.file_name}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      setDocs(unique)
    }
    setLoading(false)
  }

  const handleUpload = async () => {
    const file = fileRef.current?.files?.[0]
    if (!file || !projectId.trim()) { setUploadStatus('Please select a PDF and enter a Project ID.'); return }
    setUploading(true)
    setUploadStatus('Uploading...')
    const formData = new FormData()
    formData.append('file', file)
    formData.append('projectId', projectId.trim())
    try {
      const res = await fetch('/api/ingest', { method: 'POST', body: formData })
      if (res.ok) {
        setUploadStatus('Uploaded successfully!')
        setProjectId('')
        if (fileRef.current) fileRef.current.value = ''
        setShowUploadForm(false)
        await loadDocs()
      } else {
        const body = await res.json().catch(() => ({}))
        setUploadStatus(`Upload failed: ${body.details || body.error || res.status}`)
      }
    } catch { setUploadStatus('Network error. Please try again.') }
    setUploading(false)
  }

  const handleDelete = async (fileName: string, projId: string) => {
    if (!confirm(`Delete "${fileName}" from project "${projId}"?`)) return
    const { error } = await supabase.from('documents').delete().eq('file_name', fileName).eq('project_id', projId)
    if (error) alert('Delete failed: ' + error.message)
    else await loadDocs()
  }

  // Estimate file size from content length
  const estimateSize = (content: string) => {
    const kb = Math.round((content.length * 1.5) / 1024)
    return kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Nav />
      <div className="max-w-4xl mx-auto w-full px-6 py-8 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">Knowledge Base</h1>
            <p className="text-gray-500 text-sm mt-1">Manage your uploaded PDF documents</p>
          </div>
          <button
            onClick={() => setShowUploadForm(v => !v)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors shadow-sm"
          >
            + Upload New Document
          </button>
        </div>

        {/* Upload form — shown on demand */}
        {showUploadForm && (
          <div className="bg-white rounded-2xl border border-blue-100 shadow-sm p-6">
            <h2 className="font-semibold text-gray-800 mb-4 text-sm">Upload New Document</h2>
            <div className="flex flex-col sm:flex-row gap-3">
              <input type="text" value={projectId} onChange={(e) => setProjectId(e.target.value)}
                placeholder="Project ID (e.g. acme-corp-2026)"
                className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500" />
              <input ref={fileRef} type="file" accept=".pdf"
                className="flex-1 text-sm text-gray-500 border border-gray-200 rounded-xl px-3 py-2.5 bg-gray-50 cursor-pointer" />
              <button onClick={handleUpload} disabled={uploading}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors whitespace-nowrap">
                {uploading ? 'Uploading...' : 'Upload'}
              </button>
            </div>
            {uploadStatus && (
              <p className={`mt-3 text-sm ${uploadStatus.includes('success') ? 'text-green-600' : 'text-red-500'}`}>
                {uploadStatus}
              </p>
            )}
          </div>
        )}

        {/* Document cards */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center text-gray-400 text-sm">
            Loading documents...
          </div>
        ) : docs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-16 text-center">
            <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <svg className="w-7 h-7 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="text-gray-500 font-medium">No documents uploaded yet</p>
            <p className="text-sm text-gray-400 mt-1">Click &quot;Upload New Document&quot; above to get started.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {docs.map((doc) => (
              <div key={`${doc.project_id}-${doc.file_name}`}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-4 flex items-center gap-4">
                {/* PDF icon */}
                <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
                  </svg>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-800 text-sm truncate">{doc.file_name}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Uploaded {new Date(doc.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    &nbsp;·&nbsp;Size: {estimateSize(doc.content)}
                  </p>
                </div>

                {/* Project badge */}
                <span className="text-xs font-medium bg-blue-50 text-blue-600 px-2.5 py-1 rounded-lg shrink-0">
                  {doc.project_id}
                </span>

                {/* Green dot status */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="w-2 h-2 bg-green-500 rounded-full inline-block" />
                  <span className="text-xs text-green-600 font-medium">Processed</span>
                </div>

                {/* Delete */}
                <button onClick={() => handleDelete(doc.file_name, doc.project_id)}
                  className="text-gray-300 hover:text-red-500 transition-colors shrink-0 ml-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
