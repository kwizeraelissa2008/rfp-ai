import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import * as XLSX from 'xlsx'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const projectId = searchParams.get('projectId')

  if (!projectId) {
    return NextResponse.json({ error: 'Missing projectId' }, { status: 400 })
  }

  // Fetch all approved questions
  const { data, error } = await supabase
    .from('rfp_questions')
    .select('question, final_answer')
    .eq('project_id', projectId)
    .eq('status', 'approved')

  if (error || !data) {
    return NextResponse.json({ error: 'Failed to fetch data' }, { status: 500 })
  }

  // Create Excel file
  const worksheet = XLSX.utils.json_to_sheet(data)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'RFP Answers')
  
  // Generate buffer
  const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })
  const buffer = Buffer.from(excelBuffer)

  // Return as downloadable file
  return new NextResponse(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename=${projectId}_completed.xlsx`,
    },
  })
}