/**
 * src/app/monitor/[token]/route.js
 *
 * Route Handler público que serve o monitor.html para Smart TV / tablet.
 * Sem header/sidebar do Vuexy — tela cheia pura.
 *
 * Estratégia:
 *   - Lê o HTML estático de public/monitor/index.html
 *   - Injeta window.__MONITOR_TOKEN__ = '<token>' antes do </head>
 *   - Aponta o Font Awesome para /monitor/css/all.css (com ou sem barra inicial no HTML)
 *   - Injeta public/monitor/stale.js antes do </body> (card cinza sem sinal)
 *   - Injeta public/monitor/ui.js antes do </body> (botão de tela cheia)
 *   - Serve o HTML diretamente como Response
 *
 * IMPORTANTE: Este arquivo deve ser route.js (Route Handler), não page.jsx.
 * Retornar NextResponse de um Server Component (page.jsx) é inválido no
 * Next.js e causa o erro RSC: "Only plain objects can be passed to Client Components".
 */

import { readFile } from 'fs/promises'
import { join } from 'path'
import { NextResponse } from 'next/server'

export async function GET(req, { params }) {
  const { token } = await params

  // Lê o HTML estático
  const htmlPath = join(process.cwd(), 'public', 'monitor', 'index.html')
  let html
  try {
    html = await readFile(htmlPath, 'utf-8')
  } catch {
    return new NextResponse('Monitor não encontrado', { status: 404 })
  }

  // Injeta o token como variável global JS antes do </head>
  const injection = `<script>window.__MONITOR_TOKEN__ = ${JSON.stringify(token)};</script>\n`
  html = html.replace('</head>', injection + '</head>')

  // Font Awesome: o arquivo fica em /monitor/css/all.css (fora do Git).
  // Aceita o href com ou sem barra inicial, para não depender da URL da página.
  html = html.replace(/href=(["'])\/?css\/all\.css\1/g, 'href="/monitor/css/all.css"')

  // Card cinza quando o atleta deixa de enviar dados (ver public/monitor/stale.js)
  // e botão de tela cheia (ver public/monitor/ui.js)
  html = html.replace(
    '</body>',
    '<script src="/monitor/stale.js"></script>\n<script src="/monitor/ui.js"></script>\n</body>'
  )

  return new NextResponse(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}
