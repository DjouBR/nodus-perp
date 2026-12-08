/**
 * src/app/sessions/[id]/monitor/route.js
 *
 * Tela 3 — Monitor do Treinador (rota autenticada).
 * Aberta pelo botão "Monitor Treinador" do Lobby: /sessions/[id]/monitor
 *
 * Serve public/monitor/coach.html em tela cheia (sem o layout Vuexy) e injeta:
 *   window.__SESSION_ID__ — id da sessão
 *   window.__ANT_PORT__   — porta do ant-server (WebSocket)
 *   href do Font Awesome apontando para /monitor/css/all.css
 *   <script src="/monitor/coach-chart.js"> — gráfico de FC por atleta (etapa C)
 *   <script src="/monitor/coach-summary.js"> — resumo ao encerrar a sessão por outra tela
 *   <script src="/monitor/ui.js"> — ícones de tela cheia e de configuração
 *
 * Os dados da sessão e dos atletas vêm de GET /api/sessions/[id], que já aplica
 * o isolamento por tenant/coach. Aqui só validamos login e role.
 */

import { readFile } from 'fs/promises'
import { join } from 'path'
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/libs/auth'

const COACH_ROLES = ['tenant_admin', 'coach', 'academy_coach']

export async function GET(req, { params }) {
  const { id } = await params

  const session = await getServerSession(authOptions)
  if (!session?.user) {
    const login = new URL('/login', req.url)
    login.searchParams.set('callbackUrl', `/sessions/${id}/monitor`)
    return NextResponse.redirect(login)
  }
  if (!COACH_ROLES.includes(session.user.role)) {
    return NextResponse.redirect(new URL('/home', req.url))
  }
  if (!/^[\w-]+$/.test(String(id))) {
    return new NextResponse('Sessão inválida', { status: 400 })
  }

  let html
  try {
    html = await readFile(join(process.cwd(), 'public', 'monitor', 'coach.html'), 'utf-8')
  } catch {
    return new NextResponse('Monitor do treinador não encontrado', { status: 404 })
  }

  const antPort = process.env.ANT_SERVER_PORT || '3001'
  const injection =
    `<script>window.__SESSION_ID__ = ${JSON.stringify(String(id))};` +
    `window.__ANT_PORT__ = ${JSON.stringify(String(antPort))};</script>\n`
  html = html.replace('</head>', injection + '</head>')

  // Font Awesome: o arquivo fica em /monitor/css/all.css (fora do Git).
  // Aceita o href com ou sem barra inicial, para não depender da URL da página.
  html = html.replace(/href=(["'])\/?css\/all\.css\1/g, 'href="/monitor/css/all.css"')

  html = html.replace(
    '</body>',
    '<script src="/monitor/coach-chart.js"></script>\n<script src="/monitor/coach-summary.js"></script>\n<script src="/monitor/ui.js"></script>\n</body>'
  )

  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}
