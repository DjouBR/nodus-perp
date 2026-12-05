# FASE 7 — Monitoramento ANT+ em Tempo Real

> Última atualização: 05/12/2026 — Etapas 7.1 a 7.5 concluídas. A rodada de 05/12/2026 (etapa 7.6) está **commitada e ainda não testada**: ant-server (`1fb4370`), Tela 2 (`e113509`), Tela 3 e sala de espera (`1c95cdc`).

Pipeline: sensor ANT+ → `ant-server` (porta 3001) → WebSocket `/ws/heartrate` → Tela 2 (TV) e Tela 3 (treinador); gravação em `session_hr_series` a cada 5 s.

## Telas

| Tela | Rota | Acesso | Arquivos |
|---|---|---|---|
| 1 — Lobby | `/sessions/[id]/lobby` | staff | `src/views/sessions/lobby/LobbyView.jsx` |
| 2 — Monitor dos atletas (TV) | `/monitor/[token]` | público, por token | `public/monitor/index.html` + `ui.js` (o `stale.js` foi descontinuado em 05/12/2026) |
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
- `9fccd57`: card cinza quando passam 10 s sem dado ou a FC é 0 (na época, `stale.js`; em 05/12/2026 a regra foi para o `index.html`).
- Teste de 01/12/2026 com 16 atletas simultâneos: funcionou.
- Tela cheia (`c99d2e6`, `public/monitor/ui.js`): o ícone `fa-expand` do cabeçalho alterna a tela cheia e vira `fa-compress`. Testado pelo responsável em 01/12/2026: funcionou.

### ✅ 7.5 — Monitor do treinador (Tela 3) (concluída)

Tudo o que o plano original pedia para a 7.5 está entregue: tela autenticada, Encerrar sessão, Zerar calorias, Remover atleta, gráfico de histórico de FC por atleta, alertas (Z5 e atleta sem sinal) e o `PUT /api/sessions/[id]/finish`. Os ícones dos botões da Tela 3 foram corrigidos no commit `c4e7ee4`; o responsável confirmou que funcionaram. O gráfico de FC e o total de atletas corrigido foram testados e funcionaram.

**Etapa A ✅ (`9fccd57`, 26/11/2026)**
- Três modos: Lista 1 dividida, Lista 2 dividida (padrão) e Cards. Listas até 12 variáveis; cards até 6.
- Diálogo de configuração: escolher, ordenar e remover variáveis; salvo no navegador (`localStorage`, chave `nodus.coachMonitor.v1`).
- Atletas confirmados aparecem desde o início; cinza até chegar dado; alerta visual em Z5.

**Etapa B ✅ (`7babb85`, 26/11/2026)**
- Botão Encerrar: confirma e chama `PUT /api/sessions/[id]/finish`; mostra resumo (FC média e máxima, kcal, TRIMP, pontos).
- Botão Zerar kcal (todos) e menu por atleta (Zerar calorias, Remover da sessão) via mensagem `reset_calories` do WebSocket.
- Remover da sessão: desvincula o sensor (`assign-sensor` com serial nulo) e desfaz o check-in (`checkin-staff`, que alterna o valor); confere de novo após 12 s porque o `autoCheckin` pode refazer o check-in enquanto o cache do ant-server ainda resolve o sensor.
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
- **Painel lateral (`c99d2e6`, ainda não testado):** o modal tem, à direita, um card pequeno para cada variável exibida para o atleta na Tela 3 (ícone, valor e nome), mais a zona e o status. Em tela estreita, a coluna passa para baixo do gráfico.
- **Limite conhecido:** a consulta devolve no máximo 5000 amostras, as mais antigas. Numa sessão muito longa o gráfico para de crescer. Melhoria na issue #6.

### ✅ `PUT /api/sessions/[id]/finish`
- Calcula, por atleta com check-in, FC média, máxima e mínima, calorias, TRIMP Banister, TRIMP Edwards e pontos (`Z1×1,0 + Z2×1,5 + Z3×2,5 + Z4×4,0 + Z5×3,0` por minuto), grava em `session_athletes`, marca a sessão como `finished`, revoga o token do monitor e avisa o ant-server.
- Roles: `tenant_admin`, `coach`, `academy_coach`.
- **Correção `3c37eb0` (27/11/2026):** a consulta pedia `ap.hr_resting`, coluna que não existe (o nome é `hr_rest`), e a rota respondia 500 antes de gravar qualquer coisa. Também reconhece gênero `F` no TRIMP e devolve erros em JSON. Confirmado funcionando pelo responsável.

### 🔶 7.6 — Estado entre sessões e telas ao vivo (05/12/2026, commitada, NÃO testada)

Origem: testes do responsável em sessão nova, com os mesmos 4 sensores ligados e o `ant-server` sem reiniciar.

**O que o responsável observou (testes dele)**
- Cards novos começaram com as calorias acumuladas da sessão anterior.
- Um walk-in só apareceu na Tela 3 depois de atualizar a página; o card dele começou em 0 kcal, diferente dos demais.
- Ao remover um atleta pela Tela 3, o card sumiu; depois de atualizar, a sala de espera mostrou sem sensor e com check-in cinza. Recheck-in e reatribuição do sensor atualizaram a Tela 2 na hora, mas a Tela 3 só depois do refresh.
- Tela 2 repintava o card cinza com a cor antiga (zona 5, vermelho) ao voltar para a aba.
- Sessão encerrada levava cerca de 10 s para aparecer na Tela 2; alguns cards ficavam coloridos antes de ficarem cinza.
- Atleta sem dispositivo e sem check-in não aparece; depois do check-in aparecia na Tela 3 só após atualizar.

**Causas e correções**

| Problema | Causa | Correção (commit) |
|---|---|---|
| Calorias herdadas | Cache e acumulador do ant-server usavam só o id do atleta como chave | Chave `sessão|atleta`; ao encerrar, o servidor apaga calorias e leituras da sessão (`1fb4370`) |
| Fim de sessão demorado na Tela 2 | A tela só descobria o fim consultando a API a cada 60 s | O ant-server avisa `session_ended` na hora; a Tela 2 consulta a lista a cada 5 s (`1fb4370`, `e113509`) |
| Card cinza repintado | O cinza era aplicado por um timer separado do pintor da zona | A regra de cinza fica dentro de `updateCard` e é reavaliada a cada 1 s e ao voltar para a aba (`e113509`) |
| Leitura antiga tratada como nova | `initial_data` e `reset_all` não diziam a idade da leitura | Campo `ageMs` nos reenvios; as telas usam a hora real da leitura (`1fb4370`, `e113509`, `1c95cdc`) |
| Tela 2 mostrava só quem transmitia | Os cards nasciam das leituras do WebSocket | Os cards seguem a lista de confirmados; confirmado sem leitura fica cinza (`e113509`) |
| Tela 3 só atualizava com F5 | Consulta da lista a cada 30 s e atleta novo só entrava por F5 | Consulta a cada 5 s; leitura de atleta desconhecido dispara consulta na hora, no máximo uma a cada 3 s (`1c95cdc`) |
| Remoção incompleta | O ant-server não sabia da remoção | Mensagem `athlete_removed`: o servidor apaga o cache do atleta e avisa as telas; atleta removido pode voltar pelo walk-in (`1fb4370`, `1c95cdc`) |
| Cronômetros reiniciavam no F5 | A Tela 3 contava desde a abertura da tela; a Tela 2 também | As duas contam desde `training_sessions.start_datetime`, que o `PUT /start` grava com a hora real (UTC) (`e113509`, `1c95cdc`) |
| Zerar kcal atingia outras sessões | `reset_calories` sem `sessionId` zerava tudo | Tela 3 envia o `sessionId`; o ant-server aceita o campo opcional (`1fb4370`, `1c95cdc`) |

**Novidades**
- **Sala de espera (`1c95cdc`):** botão **Encerrar Sessão** (confirmação, `PUT /finish`) e painel **Sensores detectados sem atleta**, atualizado a cada 3 s pela mensagem `list_devices`. Clicar no ID copia o número para colar no campo do atleta.
- **Tela 3 (`1c95cdc`):** mensagens `session_ended` e `athlete_removed` tratadas; só aparece quem está confirmado.
- **Tela 2 (`e113509`):** `/api/monitor/[token]` passou a devolver `athletes`, `startedAt` e `serverNow`.

**Mensagens do ant-server (WebSocket)**
- Servidor → cliente: `initial_data`, `heartrate`, `reset_all` (com `ageMs` nos reenvios), `session_ended { sessionId }`, `athlete_removed { sessionId, athleteId }`, `devices { data }`, `pong`.
- Cliente → servidor: `ping`, `request_data`, `list_devices`, `reset_calories { athleteId?, sessionId? }`, `athlete_removed { sessionId, athleteId }`, `session_ended { sessionId, athleteIds }`.

**O que testar (nada abaixo foi testado ainda)**
1. Reiniciar o `ant-server` e recarregar as Telas 2 e 3.
2. Sessão nova com os mesmos sensores: as calorias devem começar em 0 para todos, inclusive walk-in.
3. Walk-in sem sensor aparece na Tela 3 em até 5 s e cinza na Tela 2; ao atribuir um sensor ligado, os dados chegam sem F5.
4. Remover atleta pela Tela 3: sai das Telas 2 e 3, a sala de espera mostra sem sensor e sem check-in, e ele não volta sozinho. Readicionar pelo walk-in deve funcionar (a Tela 3 só o aceita de volta mais de 15 s depois da remoção, e um recheck automático roda aos 12 s).
5. Trocar de aba na Tela 2 por mais de 10 s e voltar: card sem sinal continua cinza.
6. Encerrar pela Tela 3 e pela sala de espera: a Tela 2 mostra Sessão Encerrada em poucos segundos, sem cards coloridos antes.
7. F5 nas Telas 2 e 3: o cronômetro continua do mesmo ponto. Em sessão encerrada, conferir se a Tela 3 mostra a duração (depende de `end_datetime` ser gravado com a hora real do encerramento; se não for, o cronômetro fica em 00:00:00).
8. Zerar kcal na Tela 3 não deve mexer em outra sessão aberta ao mesmo tempo.
9. Painel de sensores sem atleta: ligar um sensor sem vínculo e ver o ID aparecer; vincular e ver sumir.
10. Botão Encerrar Sessão da sala de espera: aparece só com a sessão ativa, pede confirmação e encerra a sessão para as Telas 2 e 3.

**Limites conhecidos**
- A Tela 2 depende do ant-server novo; sem reiniciá-lo, ela funciona, mas trata reenvios como leitura nova.
- A lista de confirmados (id e nome) sai na rota pública por token, a mesma informação que a Tela 2 já mostrava.
- Remoção seguida de readição em menos de 12 s: o recheck pode desfazer o check-in de novo.
- Atleta que transmite sem check-in fica fora da Tela 3 até a próxima consulta (em geral até 5 s).
- Os cálculos de TRIMP, pontos e calorias não foram alterados; aguardam o documento de fórmulas do responsável.

### 🔲 Pendência da 7.6
- Atleta que aparece sem inscrição (walk-in automático): decisão de produto ainda aberta. Hoje, atleta sem inscrição fica fora das telas até ser adicionado pelo walk-in.
- Depois dos testes acima, a Fase 7 pode ser fechada e o plano segue para a Fase 8 (Prescrição de Treino).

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
| Horários da sessão | `scheduled_start` e `scheduled_end` guardam a agenda. `start_datetime` é sobrescrito com a hora real pelo `PUT /start` (valor UTC); `end_datetime` deveria ser sobrescrito no encerramento (a confirmar). O `GET /api/sessions/[id]` devolve as datas em ISO |
| Cronômetros das Telas 2 e 3 | Desde 05/12/2026 contam a partir de `start_datetime` e não reiniciam com F5. A Tela 3 corrige o relógio do computador pelo cabeçalho `Date` da resposta; a Tela 2, por `serverNow` |
| Gráfico de FC, eixo X | Mostra o tempo decorrido desde a primeira amostra do atleta, porque os `datetime` do MySQL chegam sem fuso e deslocados em 3 h. Melhoria na issue #6 |
| Gráfico de FC, 5000 amostras | A consulta usa `ORDER BY timestamp ASC LIMIT 5000` e devolve as mais antigas; sessões longas travam o gráfico. Issue #6 |
| Sessão ativa por horas | Se a sessão não é encerrada, o ant-server continua gravando nela enquanto os sensores transmitirem (visto em 01/12/2026). As amostras são gravadas com o id da sessão, então sessões diferentes não se misturam. O responsável fará mais testes antes de abrir issue |
| Painel do gráfico | Os cards laterais leem os elementos `[data-v]` dentro de `[data-aid]` da Tela 3. O `coach.html` regravado em 05/12/2026 manteve esses atributos |
| `ui.js` | Solução rápida: um script injetado ajusta ícones e tela cheia sem reescrever `index.html` e `coach.html`. Os dois foram regravados em 05/12/2026 sem mover essas linhas; o script continua necessário |
| `stale.js` | Descontinuado em 05/12/2026: a regra do cinza está em `updateCard` do `index.html`. O arquivo virou só um aviso e pode ser apagado |
| Font Awesome | O CSS e as fontes ficam em `public/monitor/css` e pasta de fontes ao lado. Essas pastas não estão no repositório. As rotas das Telas 2 e 3 apontam o `href` para `/monitor/css/all.css` |
| Zerar calorias | `reset_calories` sem `athleteId` zera todos os atletas; com `sessionId` zera só os da sessão. A Tela 3 passou a enviar o `sessionId` em 05/12/2026 |
| Reenvio de leituras | O ant-server reenvia a última leitura de cada atleta ao conectar e em `reset_all`. Desde 05/12/2026 o reenvio traz `ageMs` e as telas usam a hora real. Issue #4 aguarda teste |
| Atleta removido | Marcado como fora da Tela 3 até o walk-in; o ant-server apaga o cache dele. Atleta removido pode ser readicionado pelo walk-in |
| Confirmado sem transmissão | Aparece cinza na Tela 2, igual à Tela 3 |
| Recepcionista | Não inicia nem encerra sessão por enquanto. As permissões futuras dependem da configuração do dono da academia (Fase 13). Não implementar antes |
| Ranking animado da Tela 2 | Fica para a Fase 12 (Gamificação) |
| Configuração da Tela 3 | Salva por navegador; mover para o banco por usuário fica para depois |
| Total de atletas | `GET /api/athletes` devolvia `total: data.length`. Corrigido em `b410833` (confirmado pelo responsável). Os cards Ativos, Inativos e Com sensor ainda contam só a página: issue #5 |

## Pendências da Fase 7

- [ ] Testar a rodada de 05/12/2026 (lista "O que testar" na etapa 7.6).
- [ ] Confirmar onde ficam `css/all.css` e as fontes no computador do responsável e decidir se entram no Git (verificar a licença do Font Awesome antes). Sem isso, o deploy fica sem ícones.
- [ ] Testar o painel lateral do gráfico.
- [ ] Mais testes do gráfico de FC (atletas ao vivo, vários atletas abertos em sequência, sessão encerrada).
- [ ] Decidir o walk-in automático (atleta sem inscrição).
- [ ] Issue #6: gráfico de FC (eixo de tempo, 5000 amostras, séries extras com botões).
- [ ] Issue #5: cards Ativos, Inativos e Com sensor da tela de atletas.
- [ ] Issue #4: fechar depois do teste da rodada de 05/12/2026.
- [ ] Issue #3: ID do sensor no cadastro do atleta e inventário de sensores da academia.
- [ ] Sessão ativa por horas: o responsável fará mais testes e decidirá se abre issue.
- [ ] Conferir as fórmulas e os dados da Tela 3 (TRIMP, TRIMP/min, HRR, deriva, tempo nas zonas alvo) contra os valores gravados pelo `/finish`, usando o documento de fórmulas do responsável.
- [ ] Fontes de dados para EPOC, MI, ML, PSE e VFC.
- [ ] Salvar a configuração da Tela 3 no banco, por usuário.
- [ ] Mover `ui.js` para dentro dos HTML e trocar o `href` do Font Awesome direto neles.
- [ ] Apagar `public/monitor/stale.js` (descontinuado).
- [ ] Acrescentar no topo do `DEVELOPMENT_PLAN.md` a linha que aponta para `docs/plano/README.md`.
