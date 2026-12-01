/**
 * public/monitor/ui.js — ajustes de interface compartilhados das Telas 2 e 3.
 *
 * - Tela 2 (index.html): o ícone fa-expand do cabeçalho passa a alternar a tela cheia.
 * - Telas 2 e 3: o ícone troca entre fa-expand e fa-compress conforme o estado.
 * - Tela 3 (coach.html): o botão de configuração (#bCfg) usa o ícone de engrenagem.
 *   O botão de tela cheia da Tela 3 (#bFs) já tem a função no próprio coach.html.
 *
 * Injetado pelas rotas src/app/monitor/[token]/route.js e
 * src/app/sessions/[id]/monitor/route.js.
 */
;(function () {
  'use strict'
  var own = document.getElementById('bFs')
  var ic2 = document.querySelector('i.fa-expand')
  var icon = own ? own.querySelector('i') : ic2

  function toggle() {
    if (document.fullscreenElement) document.exitFullscreen()
    else if (document.documentElement.requestFullscreen)
      document.documentElement.requestFullscreen().catch(function () {})
  }

  if (!own && ic2 && ic2.parentNode) {
    var btn = ic2.parentNode
    btn.style.cursor = 'pointer'
    btn.setAttribute('role', 'button')
    btn.setAttribute('title', 'Tela cheia')
    btn.addEventListener('click', toggle)
  }

  function sync() {
    if (!icon) return
    var fs = !!document.fullscreenElement
    icon.classList.toggle('fa-expand', !fs)
    icon.classList.toggle('fa-compress', fs)
    var holder = own || (icon.parentNode && icon.parentNode.nodeType === 1 ? icon.parentNode : null)
    if (holder) holder.setAttribute('title', fs ? 'Sair da tela cheia' : 'Tela cheia')
  }
  document.addEventListener('fullscreenchange', sync)
  sync()

  var cfg = document.querySelector('#bCfg i')
  if (cfg) cfg.className = 'fa-solid fa-gear'
})()
