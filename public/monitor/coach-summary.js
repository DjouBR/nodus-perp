/**
 * public/monitor/coach-summary.js — Tela 3: resumo ao encerrar por outra tela.
 *
 * Script independente do coach.html (como o coach-chart.js). Consulta o estado da sessão a cada 4 s
 * em GET /api/sessions/[id]/summary. Quando vê a sessão passar de ativa para encerrada e o modal
 * de resumo (#sum) ainda não foi aberto, preenche e mostra o mesmo modal que o botão Encerrar da
 * Tela 3 mostra. Assim, encerrar pela sala de espera também exibe o resumo aqui.
 *
 * Não abre o resumo ao carregar uma sessão que já estava encerrada. Usa os elementos #sum e #sumB
 * do coach.html. Se esses ids mudarem, este script precisa acompanhar.
 */
(function () {
  'use strict'
  var sid = window.__SESSION_ID__
  var box = document.getElementById('sum')
  var body = document.getElementById('sumB')
  if (!sid || !box || !body) return

  var last = null
  var shown = false

  // Se o resumo local já abriu (encerrou pela própria Tela 3), não abre outro
  new MutationObserver(function () { if (!box.hidden) shown = true })
    .observe(box, { attributes: true, attributeFilter: ['hidden'] })

  function cell(tr, value) {
    var td = document.createElement('td')
    td.textContent = value
    tr.appendChild(td)
  }

  function render(list) {
    body.innerHTML = ''
    if (!list.length) {
      var r0 = document.createElement('tr')
      var c0 = document.createElement('td')
      c0.colSpan = 6
      c0.textContent = 'Nenhum dado de FC foi gravado nesta sessão.'
      r0.appendChild(c0)
      body.appendChild(r0)
    }
    list.forEach(function (x) {
      var tr = document.createElement('tr')
      cell(tr, x.name || x.athleteId)
      cell(tr, x.avgHr)
      cell(tr, x.maxHr)
      cell(tr, Math.round(x.calories || 0))
      cell(tr, Math.round(x.trimp || 0))
      cell(tr, Math.round(x.points || 0))
      body.appendChild(tr)
    })
    box.hidden = false
  }

  function poll() {
    fetch('/api/sessions/' + sid + '/summary', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null })
      .then(function (j) {
        if (!j) return
        if (last === 'active' && j.status === 'finished' && !shown) {
          shown = true
          render(j.summary || [])
        }
        last = j.status
      })
      .catch(function () {})
  }

  poll()
  setInterval(poll, 4000)
})()
