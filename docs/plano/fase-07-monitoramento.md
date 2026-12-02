# FASE 7 — Monitoramento ANT+ em Tempo Real

> Última atualização: 01/12/2026 (noite) — Etapas 7.1 a 7.5 concluídas (Telas 1, 2 e 3). Falta a etapa 7.6 e o teste do painel lateral do gráfico e dos ícones da Tela 3.

Pipeline: sensor ANT+ → `ant-server` (porta 3001) → WebSocket `/ws/heartrate` → Tela 2 (TV) e Tela 3 (treinador); gravação em `session_hr_series` a cada 5 s.

## Telas

| Tela | Rota | Acesso | Arquivos |
|---|---|---|---|
| 1 — Lobby | `/sessions/[id]/lobby` | staff | `src/views/sessions/lobby/LobbyView.jsx` |
| 2 — Monitor dos atletas (TV) | `/monitor/[token]` | público, por token | `public/monitor/index.html` + `stale.js` + `ui.js` |
| 3 — Monitor do treinador | `/sessions/[id]/monitor` | `tenant_admin`, `coach`, `academy_coach` | `public/monitor/coach.html` + `coach-chart.js` + `ui.js` |

## Etapas

### ✅ 7.1 — Servidor ANT+/WebSocket (26/03/2026)
- `ant-server/antService.js`: Continuous Scanning Mode, 42+ dispositivos.
- `ant-server/websocketServer.js`: resolve atleta e sessão por `DeviceId`, cache de 10 s, zonas de FC, calorias em memória, broadcast `heartrate`.
- `ant-server/db.js`: consultas MySQL diretas (`resolveAthleteByDeviceId`, `autoCheckin`, `insertHrSeries`, `updateSessionAthleteAggregates`, `getAllActiveSensors`).
- `ant-server/index.js`: HTTP + WebSocket; REST mínima `/health`, `/ant/*`.

### ✅ 7.2 — Persistência de FC (27/03/2026)
- Tabela `session_hr_series`; throttle de 5 s por atleta; `autoCheckin` ao detectar FC em sessão ativa.

### ✅ 7.3 — Lobby (Tela 1) (01 a 03/04/2026 e 11/2026)
- Check-in manual, walk-in (`POST /api/sessions/[id]/walkin`), link do monitor, iniciar sessão.
- **Vínculo de sensor por ID** (`433bae7`): campo numérico (1 a 65535), `PUT /api/sessions/[id]/assign-sensor` valida uso, cadastra o sensor se for novo e permite desvincular. O texto Sensor 42873 do chip é só visual; o valor gravado é `42873`.
- **Correção de resolução de sessão no ant-server** (`ae4310a`): sessões `active` resolvem sem depender da janela de horário (a janela vale só para `scheduled`); sensores cadastrados depois do início do servidor são registrados a cada 15 s; log `[DB] Device N: ...` a cada 30 s para sensor não resolvido.

### ✅ 7.4 — Monitor dos atletas / TV (Tela 2)
- 02/04/2026: tela fullscreen por token, grade por número de atletas, overlays Sessão Encerrada e Sessão em Breve.
- `3d75166`: protocolo real do ant-server (`initial_data`, `heartrate`, `reset_all`, `pong`), filtro por sessão.
- `7634e78`: grade em CSS Grid sem rolagem, cabeçalho colado no topo com 100% da largura, nome limitado a 16 caracteres, moedas e anel como no modelo.
- `9fccd57`: card cinza quando passam 10 s sem dado ou a FC é 0 (`public/monitor/stale.js`, injetado por `src/app/monitor/[token]/route.js`).
- Teste de 01/12/2026 com 16 atletas simultâneos: funcionou.
- Tela cheia (`c99d2e6`, `public/monitor/ui.js`): o ícone `fa-expand` do cabeçalho alterna a tela cheia e vira `fa-compress`. Testado pelo responsável em 01/12/2026: funcionou.

### ✅ 7.5 — Monitor do treinador (Tela 3) (concluída)

Tudo o que o plano original pedia para a 7.5 está entregue: tela autenticada, Encerrar sessão, Zerar calorias, Remover atleta, gráfico de histórico de FC por atleta, alertas (Z5 e atleta sem sinal) e o `PUT /api/sessions/[id]/finish`.

**Etapa A ✅ (`9fccd57`, 26/11/2026)**
- Três modos: Lista 1 dividida, Lista 2 dividida (padrão) e Cards. Listas até 12 variáveis; cards até 6.
- Diálogo de configuração: escolher, ordenar e remover variáveis; salvo no navegador (`localStorage`, chave `nodus.coachMonitor.v1`).
- Atletas confirmados aparecem desde o início; cinza até chegar dado; alerta visual em Z5.

**Etapa B ✅ (`7babb85`, 26/11/2026)**
- Botão Encerrar: confirma e chama `PUT /api/sessions/[id]/finish`; mostra resumo (FC média e máxima, kcal, TRIMP, pontos).
- Botão Zerar kcal (todos) e menu por atleta (Zerar calorias, Remover da sessão) via mensagem `reset_calories` do WebSocket.
- Remover da sessão: desvincula o sensor (`assign-sensor` com serial nulo) e desfaz o check-in (`checkin-staff`, que alterna o valor); confere de novo após 12 s porque o `autoCheckin` pode refazer o check-in enquanto o cache do ant-server (10 s) ainda resolve o sensor.
- Alertas no cabeçalho: contagem de atletas sem sinal e em Z5; a linha mostra há quanto tempo está sem sinal.
- Os botões de controle somem com a sessão encerrada ou cancelada.
- Testada pelo responsável em 01/12/2026 com 16 atletas simultâneos: funcionou. O botão Encerrar já estava funcionando depois da correção `3c37eb0`.

**Etapa C ✅ (`b410833` e `c99d2e6`, 01/12/2026)**
- Menu ⋮ do atleta ganha **Gráfico de FC**: modal com a curva de FC da sessão.
- Faixas coloridas por zona (60/70/80/90% da FC máxima do atleta), linha colorida pela zona de cada amostra, cursor com hora, bpm e zona.
- Filtros: 5 min, 15 min, 30 min e tudo. Resumo com última, média, máxima, mínima e número de amostras. Atualiza a cada 5 s.
- Os dados vêm do banco por `GET /api/sessions/[id]/hr-series?athleteId=` (login, role de treinador e mesma sessão do tenant ou do coach). Por isso o gráfico mostra também o que aconteceu antes de a tela ser aberta.
- Implementado em `public/monitor/coach-chart.js`, que não depende do `coach.html`; a rota `src/app/sessions/[id]/monitor/route.js` injeta o script antes de `</body>`.
- Testado pelo responsável em 01/12/2026: funcionou bem; precisa de mais testes no futuro.
- **Painel lateral (`c99d2e6`, ainda não testado):** o modal tem, à direita, um card pequeno para cada variável exibida para o atleta na Tela 3 (ícone, valor e nome), mais a zona e o status. Os valores são lidos da própria linha ou card do atleta na Tela 3 e atualizam a cada 1 s. Em tela estreita, a coluna passa para baixo do gráfico.
- **Limite conhecido:** a consulta devolve no máximo 5000 amostras, as mais antigas. Numa sessão muito longa o gráfico para de crescer (visto em 01/12/2026, com a sessão da manhã ativa o dia todo). Melhoria na issue #6.

**Ícones da Tela 3 (01/12/2026)**
- Nenhum ícone dos botões da Tela 3 aparecia (Lista 1, Lista 2, Cards, configuração, Zerar kcal, Encerrar).
- Causa: o `coach.html` pede o Font Awesome em `/css/all.css`; o arquivo que a Tela 2 usa com sucesso é `css/all.css` relativo à pasta `/monitor/`, isto é, `/monitor/css/all.css`. Na aba Rede o arquivo aparecia com status 200 mesmo sem ícones, o que indica que a Tela 3 recebia uma página HTML no lugar do CSS.
- Correção: as duas rotas (Telas 2 e 3) trocam qualquer `href` para `css/all.css` (com ou sem barra inicial) por `/monitor/css/all.css` antes de servir o HTML. Ainda não testada na Tela 3.
- No `ui.js`, a engrenagem (`fa-gear`) do botão de configuração e o ícone `fa-compress` da tela cheia dependem do mesmo CSS.

### ✅ `PUT /api/sessions/[id]/finish`
- Calcula, por atleta com check-in, FC média, máxima e mínima, calorias, TRIMP Banister, TRIMP Edwards e pontos (`Z1×1,0 + Z2×1,5 + Z3×2,5 + Z4×4,0 + Z5×3,0` por minuto), grava em `session_athletes`, marca a sessão como `finished`, revoga o token do monitor e avisa o ant-server.
- Roles: `tenant_admin`, `coach`, `academy_coach`.
- **Correção `3c37eb0` (27/11/2026):** a consulta pedia `ap.hr_resting`, coluna que não existe (o nome é `hr_rest`), e a rota respondia 500 antes de gravar qualquer coisa. Também reconhece gênero `F` no TRIMP (o banco guarda `M`, `F` ou `other`) e devolve erros em JSON. Confirmado funcionando pelo responsável.

### 🔲 7.6 — Check-in automático via FC (próxima etapa)
- Já funciona pelo `autoCheckin` do ant-server: ao detectar FC de um sensor vinculado numa sessão ativa, o atleta recebe check-in sozinho.
- Falta decidir e fechar: o que fazer com a remoção manual (a Tela 3 desfaz o check-in e desvincula o sensor, mas o `autoCheckin` pode refazê-lo até o cache de 10 s expirar), o comportamento de atletas que aparecem sem inscrição (walk-in automático) e a relação com a issue #4 (reenvio de leituras antigas).
- Depois da 7.6, a Fase 7 está fechada e o plano segue para a Fase 8 (Prescrição de Treino).

## Catálogo de variáveis da Tela 3

| Variável | Ícone | Cor | Situação |
|---|---|---|---|
| FC | heart-pulse | vermelho | Disponível |
| %FCMáx | percent | laranja escuro | Disponível |
| EPOC | fire-flame-curved | vermelho | Em breve (falta fórmula) |
| TRIMP | battery-three-quarters | âmbar | Disponível (estimativa ao vivo) |
| TRIMP/min | gauge-high | vermelho | Disponível (TRIMP do último minuto) |
| MI | person-running | azul | Em breve (precisa de dado de movimento) |
| ML | bolt | ciano | Em breve (precisa de dado de movimento) |
| HRR | arrow-trend-down | verde | Disponível (queda da FC 1 min após o pico dos últimos 5 min) |
| Tempo nas zonas alvo | stopwatch | ciano | Disponível (usa `target_zone_min` e `target_zone_max` da sessão) |
| Deriva cardíaca | arrow-trend-up | laranja | Disponível (2ª metade x 1ª metade da FC média; exige cerca de 10 min) |
| PSE | face-tired | roxo | Em breve (entrada manual) |
| VFC / DFA α1 | wave-square | verde-azulado | Em breve (exige intervalos RR, hoje descartados) |
| kcal | fire (duotone) | laranja/vermelho | Disponível (só nas listas) |
| Pontos | coins (duotone) | dourado/cinza | Disponível |

Os ícones e as cores seguem a primeira linha do esboço `teste-monitor-prof2.html`.

## Decisões e descobertas

| Item | Decisão ou descoberta |
|---|---|
| Zeros no terminal | Vêm da lib `ant-plus-next`; ignorar |
| Timezone MySQL | Rodava em UTC; corrigido com `default-time-zone = '-03:00'` no `my.ini` |
| `sensors.serial` | Guarda o `DeviceId` ANT+ numérico real (ex.: `42873`); valores como `ANT0001` são ignorados |
| `session_id = null` | Ocorre quando a sessão não está `active`; corrigido em `ae4310a` para não depender da janela de horário |
| Grade da Tela 2 | Usar CSS Grid com colunas e linhas fixas; calcular larguras em pixels quebrava linha quando a barra de rolagem aparecia |
| TRIMP ao vivo | Usa a mesma fórmula do `/finish` (sem o fator 0,64 da fórmula original de Banister) para o número da tela bater com o do fechamento. Revisar nos dois lugares |
| FC de repouso | A coluna de `athlete_profiles` é `hr_rest`. O `/finish` usava `hr_resting` e falhava (corrigido em `3c37eb0`). Sem valor, o cálculo usa 60 bpm |
| Gênero | `users.gender` guarda `M`, `F` ou `other`. Qualquer comparação deve usar `/^f/i` |
| Cronômetro da Tela 3 | Conta desde a abertura da tela com a sessão ativa (reabrir a aba reinicia a contagem); não usa o horário de início por causa do fuso |
| Gráfico de FC, eixo X | Mostra o tempo decorrido desde a primeira amostra do atleta, porque os `datetime` do MySQL chegam sem fuso e deslocados em 3 h. Melhoria na issue #6 |
| Gráfico de FC, 5000 amostras | A consulta usa `ORDER BY timestamp ASC LIMIT 5000` e devolve as mais antigas; sessões longas travam o gráfico. Issue #6 |
| Sessão ativa por horas | Se a sessão não é encerrada, o ant-server continua gravando nela enquanto os sensores transmitirem (visto em 01/12/2026: sessão da manhã recebendo amostras até a noite). As amostras são gravadas com o id da sessão, então sessões diferentes não se misturam. O responsável fará mais testes antes de abrir issue |
| Painel do gráfico | Os cards laterais leem os elementos `[data-v]` dentro de `[data-aid]` da Tela 3. Se o coach.html mudar esses atributos, o painel precisa acompanhar |
| `ui.js` | Solução rápida: um script injetado ajusta ícones e tela cheia sem reescrever `index.html` e `coach.html`. Quando algum dos dois for regravado, mover essas linhas para o HTML e apagar o script |
| Font Awesome | O CSS e as fontes ficam em `public/monitor/css` e pasta de fontes ao lado (a Tela 2 usa `css/all.css` relativo). Essas pastas não estão no repositório (a pasta `public` do Git só tem `monitor/` com 5 arquivos). As rotas das Telas 2 e 3 apontam o `href` para `/monitor/css/all.css` |
| Alteração local não commitada | O `index.html` local do responsável tem `css/all.css` sem a barra inicial desde 24/11/2026 (commit não feito). A rota passa a normalizar o `href`, então a diferença não importa |
| Zerar calorias | A mensagem `reset_calories` sem `athleteId` zera todos os atletas do ant-server, não só os da sessão |
| Reenvio de leituras | O ant-server reenvia a última leitura de cada atleta ao conectar (`initial_data`) e em `reset_all`; os clientes tratam como leitura nova. Ver issue #4 |
| Configuração da Tela 3 | Salva por navegador; mover para o banco por usuário fica para depois |
| Total de atletas | `GET /api/athletes` devolvia `total: data.length` (total da página). Corrigido em `b410833` (confirmado pelo responsável). Os cards Ativos, Inativos e Com sensor ainda contam só a página: issue #5 |

## Pendências da Fase 7

- [ ] Testar os ícones da Tela 3 depois da correção do caminho do Font Awesome (incluindo a engrenagem e o `fa-compress`).
- [ ] Confirmar onde ficam `css/all.css` e as fontes no computador do responsável e decidir se entram no Git (verificar a licença do Font Awesome antes). Sem isso, o deploy fica sem ícones.
- [ ] Testar o painel lateral do gráfico.
- [ ] Mais testes do gráfico de FC (atletas ao vivo, vários atletas abertos em sequência, sessão encerrada).
- [ ] Etapa 7.6: check-in automático via FC (decisões acima).
- [ ] Issue #6: gráfico de FC (eixo de tempo, 5000 amostras, séries extras com botões).
- [ ] Issue #5: cards Ativos, Inativos e Com sensor da tela de atletas.
- [ ] Issue #4: corrigir o reenvio de leituras antigas (ant-server e clientes).
- [ ] Issue #3: ID do sensor no cadastro do atleta e inventário de sensores da academia.
- [ ] Sessão ativa por horas: o responsável fará mais testes e decidirá se abre issue.
- [ ] Conferir as fórmulas e os dados da Tela 3 (TRIMP, TRIMP/min, HRR, deriva, tempo nas zonas alvo) contra os valores gravados pelo `/finish`.
- [ ] Fontes de dados para EPOC, MI, ML, PSE e VFC.
- [ ] Salvar a configuração da Tela 3 no banco, por usuário.
- [ ] Mover `stale.js` e `ui.js` para dentro dos HTML e trocar o `href` do Font Awesome direto neles (ligação com a issue #4).
- [ ] Cronômetro da Tela 3 a partir do início real da sessão.
- [ ] Acrescentar no topo do `DEVELOPMENT_PLAN.md` a linha que aponta para `docs/plano/README.md`.
