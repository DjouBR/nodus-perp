/**
 * GET /api/sessions/[id]/summary
 *
 * Resumo final dos atletas de uma sessão, lido do que o PUT /finish gravou em session_athletes
 * (avg_hr, max_hr, calories, trimp, points). Usado pela Tela 3 (public/monitor/coach-summary.js)
 * para mostrar o resumo quando a sessão é encerrada por outra tela, por exemplo a sala de espera.
 *
 * Resposta: { status, summary: [{ athleteId, name, avgHr, maxHr, calories, trimp, points }] }
 * Só entram atletas com check-in e com dados gravados. Mesmo isolamento do GET /api/sessions/[id].
 */

import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/libs/auth'
import { db } from '@/lib/db/index.js'
import { training_sessions, session_athletes } from '@/lib/db/schema/sessions'
import { users } from '@/lib/db/schema/users'
import { eq, and } from 'drizzle-orm'

export async function GET(req, { params }) {
  const auth = await getServerSession(authOptions)
  if (!auth) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { id } = await params

  try {
    const [row] = await db
      .select({ id: training_sessions.id, status: training_sessions.status })
      .from(training_sessions)
      .where(and(
        eq(training_sessions.id, id),
        auth.user.tenant_id
          ? eq(training_sessions.tenant_id, auth.user.tenant_id)
          : eq(training_sessions.coach_id, auth.user.id)
      ))

    if (!row) return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })

    const rows = await db
      .select({
        athlete_id: session_athletes.athlete_id,
        name:       users.name,
        avg_hr:     session_athletes.avg_hr,
        max_hr:     session_athletes.max_hr,
        calories:   session_athletes.calories,
        trimp:      session_athletes.trimp,
        points:     session_athletes.points,
      })
      .from(session_athletes)
      .innerJoin(users, eq(users.id, session_athletes.athlete_id))
      .where(and(
        eq(session_athletes.session_id, id),
        eq(session_athletes.checked_in, 1)
      ))
      .orderBy(users.name)

    const summary = rows
      .filter(r => r.avg_hr != null)
      .map(r => ({
        athleteId: r.athlete_id,
        name:      r.name,
        avgHr:     Number(r.avg_hr),
        maxHr:     Number(r.max_hr),
        calories:  Number(r.calories) || 0,
        trimp:     Number(r.trimp) || 0,
        points:    Number(r.points) || 0,
      }))

    return NextResponse.json({ status: row.status, summary })
  } catch (err) {
    console.error('[GET /api/sessions/id/summary]', err)
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}
