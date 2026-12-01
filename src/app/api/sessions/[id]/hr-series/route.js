/**
 * GET /api/sessions/[id]/hr-series?athleteId=<id>
 *
 * Histórico de FC de um atleta na sessão (tabela session_hr_series, 1 amostra a cada 5 s).
 * Usado pelo gráfico da Tela 3 (public/monitor/coach-chart.js).
 *
 * Acesso: tenant_admin, coach e academy_coach, apenas para sessões do próprio
 * tenant (ou do próprio coach, quando independente).
 */

import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/libs/auth'
import { db } from '@/lib/db/index.js'
import { training_sessions, session_hr_series } from '@/lib/db/schema/sessions'
import { users, athlete_profiles } from '@/lib/db/schema/users'
import { eq, and, asc } from 'drizzle-orm'

const STAFF_ROLES = ['tenant_admin', 'coach', 'academy_coach']
const MAX_POINTS = 5000

export async function GET(req, { params }) {
  try {
    const auth = await getServerSession(authOptions)
    if (!auth?.user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    if (!STAFF_ROLES.includes(auth.user.role))
      return NextResponse.json({ error: 'Acesso negado' }, { status: 403 })

    const { id } = await params
    const athleteId = new URL(req.url).searchParams.get('athleteId')
    if (!athleteId) return NextResponse.json({ error: 'athleteId é obrigatório' }, { status: 400 })

    const [sess] = await db
      .select({ id: training_sessions.id, tenant_id: training_sessions.tenant_id, coach_id: training_sessions.coach_id })
      .from(training_sessions)
      .where(eq(training_sessions.id, id))
      .limit(1)
    if (!sess) return NextResponse.json({ error: 'Sessão não encontrada' }, { status: 404 })

    const u = auth.user
    const allowed = u.tenant_id ? sess.tenant_id === u.tenant_id : sess.coach_id === u.id
    if (!allowed) return NextResponse.json({ error: 'Acesso negado' }, { status: 403 })

    const [ath] = await db
      .select({ name: users.name, hr_max: athlete_profiles.hr_max, hr_rest: athlete_profiles.hr_rest })
      .from(users)
      .leftJoin(athlete_profiles, eq(athlete_profiles.user_id, users.id))
      .where(eq(users.id, athleteId))
      .limit(1)

    const rows = await db
      .select({ ts: session_hr_series.timestamp, hr: session_hr_series.hr_bpm, zone: session_hr_series.hr_zone })
      .from(session_hr_series)
      .where(and(eq(session_hr_series.session_id, id), eq(session_hr_series.athlete_id, athleteId)))
      .orderBy(asc(session_hr_series.timestamp))
      .limit(MAX_POINTS)

    return NextResponse.json({
      athlete: { id: athleteId, name: ath?.name ?? null, hrMax: ath?.hr_max ?? 190, hrRest: ath?.hr_rest ?? null },
      points: rows.map(r => ({ t: new Date(r.ts).getTime(), hr: r.hr, zone: r.zone ?? 0 })),
    })
  } catch (error) {
    console.error('[GET /api/sessions/[id]/hr-series]', error)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
