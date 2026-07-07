import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import * as XLSX from 'xlsx'

export async function POST(request: Request) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File
    const projectId = formData.get('projectId') as string

    if (!file || !projectId) {
      return NextResponse.json({ error: 'Missing file or projectId' }, { status: 400 })
    }

    console.log(`[process-rfp] Processing Excel: ${file.name} for project: ${projectId}`)

    // Read Excel and extract questions from first column
    const arrayBuffer = await file.arrayBuffer()
    const workbook = XLSX.read(arrayBuffer, { type: 'array' })
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
    const jsonData = XLSX.utils.sheet_to_json(firstSheet, { header: 1 }) as string[][]

    const questions = jsonData
      .map(row => row[0])
      .filter(q => typeof q === 'string' && q.trim().length > 5)

    console.log(`[process-rfp] Found ${questions.length} questions`)

    const processedQuestions = []

    for (const question of questions) {
      // Generate a mock answer — no AI calls
      const mockAnswer = `Based on our company documentation, here is our response to: "${question}"\n\nOur organization maintains comprehensive policies and procedures that directly address this requirement. We have established processes in place to ensure full compliance and delivery of the requested capabilities. Please refer to the attached supporting documentation for detailed evidence and references.`

      const { data: savedQuestion, error } = await supabase
        .from('rfp_questions')
        .insert({
          project_id: projectId,
          question: question.trim(),
          ai_answer: mockAnswer,
          status: 'pending',
        })
        .select()
        .single()

      if (error) {
        console.error('[process-rfp] DB insert error:', error.message)
      } else {
        console.log(`[process-rfp] Saved question: ${question.substring(0, 50)}...`)
        processedQuestions.push(savedQuestion)
      }
    }

    console.log(`[process-rfp] Done. Processed ${processedQuestions.length} questions`)
    return NextResponse.json({ success: true, questionsProcessed: processedQuestions.length })

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('[process-rfp] Fatal error:', message)
    return NextResponse.json({ error: 'Failed to process RFP', details: message }, { status: 500 })
  }
}
