import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { PDFParse } from 'pdf-parse'

export async function POST(request: Request) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File
    const projectId = formData.get('projectId') as string

    if (!file || !projectId) {
      return NextResponse.json({ error: 'Missing file or projectId' }, { status: 400 })
    }

    console.log(`[ingest] Processing PDF: ${file.name} for project: ${projectId}`)

    // Extract text from PDF
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    const parser = new PDFParse({ data: buffer })
    const result = await parser.getText()
    const fullText = result.text

    console.log(`[ingest] Extracted ${fullText.length} characters from PDF`)

    // Split into ~1000-character chunks
    const chunks = fullText.match(/[\s\S]{1,1000}/g) || []
    console.log(`[ingest] Created ${chunks.length} chunks`)

    // Use dummy 768-dim vector — no AI calls
    const dummyEmbedding = Array(768).fill(0)

    let insertedCount = 0
    for (const chunk of chunks) {
      const { error } = await supabase.from('documents').insert({
        project_id: projectId,
        file_name: file.name,
        content: chunk,
        embedding: dummyEmbedding,
      })

      if (error) {
        console.error('[ingest] DB insert error:', error.message)
      } else {
        insertedCount++
      }
    }

    console.log(`[ingest] Inserted ${insertedCount}/${chunks.length} chunks`)
    return NextResponse.json({ success: true, chunksProcessed: insertedCount })

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('[ingest] Fatal error:', message)
    return NextResponse.json({ error: 'Failed to process PDF', details: message }, { status: 500 })
  }
}
