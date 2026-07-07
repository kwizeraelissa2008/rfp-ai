'use client'
import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Nav from '@/components/Nav'

function UploadCard({
  type,
  title,
  subtitle,
  accept,
  file,
  onFile,
}: {
  type: 'pdf' | 'excel'
  title: string
  subtitle: string
  accept: string
  file: File | null
  onFile: (f: File | null) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  return (
    <div
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        const dropped = e.dataTransfer.files[0]
        if (dropped) onFile(dropped)
      }}
      className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 flex flex-col items-center gap-4 transition-all
        ${dragging
          ? 'border-blue-400 bg-blue-50'
          : file
            ? 'border-green-400 bg-green-50'
            : 'border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50/50'}`}
    >
      <input ref={inputRef} type="file" accept={accept} className="hidden"
        onChange={(e) => onFile(e.target.files?.[0] || null)} />

      {/* Icon */}
      <div className={`w-16 h-16 rounded-2xl flex items-center justify-center
        ${file ? 'bg-green-100' : type === 'pdf' ? 'bg-red-100' : 'bg-green-100'}`}>
        {file ? (
          <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
          </svg>
        ) : type === 'pdf' ? (
          <svg className="w-8 h-8 text-red-500" fill="currentColor" viewBox="0 0 24 24">
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" />
            <path fill="white" d="M14 2v6h6" />
            <text x="5" y="18" fontSize="5" fill="white" fontWeight="bold">PDF</text>
          </svg>
        ) : (
          <svg className="w-8 h-8 text-green-600" fill="currentColor" viewBox="0 0 24 24">
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" />
            <path fill="white" d="M14 2v6h6" />
            <text x="4" y="18" fontSize="4" fill="white" fontWeight="bold">XLS</text>
          </svg>
        )}
      </div>

      <div className="text-center">
        <p className="font-semibold text-gray-800">{title}</p>
        {file ? (
          <p className="text-sm text-green-600 font-medium mt-1 truncate max-w-[180px]">{file.name}</p>
        ) : (
          <p className="text-xs text-gray-400 mt-1">{subtitle}</p>
        )}
      </div>
    </div>
  )
}

export default function Home() {
  const [projectId, setProjectId] = useState('')
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [excelFile, setExcelFile] = useState<File | null>(null)
  const [status, setStatus] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  const handleProcess = async () => {
    if (!projectId.trim() || !pdfFile || !excelFile) {
      setError('Please enter a Project ID and upload both files.')
      return
    }
    setError('')
    setIsLoading(true)

    setStatus('Uploading Knowledge Base (PDF)...')
    const formDataPdf = new FormData()
    formDataPdf.append('file', pdfFile)
    formDataPdf.append('projectId', projectId.trim())
    try {
      const pdfRes = await fetch('/api/ingest', { method: 'POST', body: formDataPdf })
      if (!pdfRes.ok) {
        const body = await pdfRes.json().catch(() => ({}))
        setError(`PDF upload failed: ${body.details || body.error || pdfRes.status}`)
        setIsLoading(false); return
      }
    } catch {
      setError('Network error uploading PDF.'); setIsLoading(false); return
    }

    setStatus('Processing RFP Questions...')
    const formDataExcel = new FormData()
    formDataExcel.append('file', excelFile)
    formDataExcel.append('projectId', projectId.trim())
    try {
      const rfpRes = await fetch('/api/process-rfp', { method: 'POST', body: formDataExcel })
      if (!rfpRes.ok) {
        const body = await rfpRes.json().catch(() => ({}))
        setError(`RFP processing failed: ${body.details || body.error || rfpRes.status}`)
        setIsLoading(false); return
      }
      router.push(`/review?projectId=${encodeURIComponent(projectId.trim())}`)
    } catch {
      setError('Network error processing RFP.'); setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Nav />

      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-2xl">

          {/* Project ID */}
          <div className="mb-6">
            <label className="block text-sm font-semibold text-gray-600 mb-2">
              Project ID <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              placeholder="e.g. acme-corp-2026"
              className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50"
            />
          </div>

          {/* Upload cards */}
          <div className="grid grid-cols-2 gap-5 mb-6">
            <UploadCard
              type="pdf"
              title="Upload Knowledge Base"
              subtitle="Drag & drop or click to upload"
              accept=".pdf"
              file={pdfFile}
              onFile={setPdfFile}
            />
            <UploadCard
              type="excel"
              title="Upload RFP Questionnaire"
              subtitle="Drag & drop or click to upload"
              accept=".xlsx,.xls"
              file={excelFile}
              onFile={setExcelFile}
            />
          </div>

          {/* Error */}
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-600 rounded-xl px-4 py-3 text-sm">
              {error}
            </div>
          )}

          {/* Status */}
          {isLoading && status && (
            <div className="mb-4 bg-blue-50 border border-blue-200 text-blue-700 rounded-xl px-4 py-3 text-sm flex items-center gap-2">
              <svg className="animate-spin h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
              {status}
            </div>
          )}

          {/* Generate button */}
          <button
            onClick={handleProcess}
            disabled={isLoading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-bold py-3.5 rounded-xl text-base transition-colors shadow-md"
          >
            {isLoading ? 'Processing...' : 'Generate Answers'}
          </button>
        </div>
      </div>
    </div>
  )
}
