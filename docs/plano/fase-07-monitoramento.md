# FASE 7 — Monitoramento ANT+ em Tempo Real

> Última atualização: 14/12/2026 — **FASE 7 CONCLUÍDA em 14/12/2026.** As etapas 7.1 a 7.6 estão entregues. O responsável testou e confirmou em 14/12 a lista de sensores sem atleta, o frequencímetro fora do banco e o encerramento pela sala de espera com resumo na Tela 3 e cronômetro. O que ficou para depois está em Backlog herdado e em Verificações transversais.

Pipeline: sensor ANT+ → `ant-server` (porta 3001) → WebSocket `/ws/heartrate` → Tela 2 (TV) e Tela 3 (treinador); gravação em `session_hr_series` a cada 5 s.

## Telas

| Tela | Rota | Acesso | Arquivos |
|---|---|---|---|
| 1 — Lobby (sala de espera) | `/sessions/[id]/lobby` | staff | `src/views/sessions/lobby/LobbyView.jsx` |
| 2 — Monitor dos atletas (TV) | `/monitor/[token]` | público, por token | `public/monitor/index.html` + `ui.js` (o `stale.js` foi descontinuado em 05/12/2026) |
| 3 — Monitor do treinador | `/sessions/[id]/monitor` | `tenant_admin`, `coach`, `academy_coach` | `public/monitor/coach.html` + `coach-chart.js` + `coach-summary.js` + `ui.js` |

## Etapas

### ✅ 7.1 — Servidor ANT+/WebSocket (26/03/2026)
- `ant-server/antService.js`: Continuous Scanning Mode, 42+ dispositivos.
- `ant-server/websocketServer.js`: resolve atleta e sessão por `DeviceId`, cache de 10 s, zonas de FC, calorias em memória, broadcast `heartrate`.
- `ant-server/db.js`: consultas MySQL diretas (`resolveAthleteByDeviceId`, `autoCheckin`, `insertHrSeries`, `updateSessionAthleteAggregates`, `getAllActiveSensors`).
- `ant-server/index.js`: HTTP + WebSocket; REST mínima `/health`, `/ant/*`, `/session/ended`, `/athlete/removed`.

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

### ✅ 7.5 — Monitor do treinador (Tela 3)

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
- **Correção `1f5e318` (07/12/2026):** `end_datetime` passou a ser gravado em UTC, como o `/start` grava o início (antes era `NOW()`, hora local do MySQL, 3 h de diferença para a Tela 3).

### ✅ 7.6 — Estado entre sessões e telas ao vivo (05, 07 e 10/12/2026; concluída em 14/12/2026)

#### Rodada de 05/12/2026 (`1fb4370`, `e113509`, `1c95cdc`, documentação `8808729`)

Origem: testes do responsável em sessão nova, com os mesmos 4 sensores ligados e o `ant-server` sem reiniciar.

**Problemas observados e correções**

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

**Novidades da rodada:** botão Encerrar Sessão e painel Sensores detectados sem atleta na sala de espera (`1c95cdc`); `/api/monitor/[token]` passou a devolver `athletes`, `startedAt` e `serverNow` (`e113509`).

#### Rodada de 07/12/2026 (`1f5e318`)

**O que o responsável observou**
1. A lista de sensores sem atleta da sala de espera ficou vazia, embora o terminal do ant-server mostrasse leituras.
2. Remover o atleta pela Tela 3 funcionava; desfazer o check-in pela sala de espera nem sempre tirava os cards, e às vezes os cards voltavam depois de algum tempo, com o check-in refeito ao atualizar.
3. Ao desfazer e refazer o check-in pela sala de espera, as calorias continuavam de onde pararam. Pela Tela 3 começavam do zero.
4. Cronômetro igual nas duas telas e continuando após F5: corrigido.
5. Pedidos: a sala de espera deveria atualizar sozinha, o resumo deveria aparecer na Tela 3 quando a sessão fosse encerrada pela sala de espera, e o layout da sala de espera deveria usar toda a largura.

**Causas e correções**

| Problema | Causa | Correção |
|---|---|---|
| Check-in que voltava e cards que não saíam | Desfazer o check-in na sala de espera não avisava o ant-server. O cache de resolução (10 s) mantinha o atleta ligado à sessão e o próximo ciclo de gravação (5 s) rodava o `autoCheckin`, que refaz o check-in. Dependia de a gravação cair nessa janela, por isso não havia padrão | `checkin-staff` avisa `POST /athlete/removed` do ant-server ao desfazer o check-in; o servidor apaga cache e calorias e avisa as telas |
| Calorias continuando | O acumulador de calorias do ant-server não era apagado ao desfazer o check-in | Mesmo aviso `athlete_removed` apaga o acumulador. O vínculo do sensor não é desfeito ao desfazer o check-in (decisão: o sensor continua vinculado para o recheck) |
| Sala de espera não atualizava | Só carregava no início | Consulta automática a cada 4 s (check-ins, sensores, status); pausa com a aba oculta; não sobrescreve uma ação feita nos últimos 2,5 s |
| Resumo ausente na Tela 3 | Quem encerrava pela sala de espera não dava ao monitor do treinador o resumo, que só aparecia ao encerrar pela própria Tela 3 | `GET /api/sessions/[id]/summary` e `public/monitor/coach-summary.js` (injetado na Tela 3): ao ver a sessão passar de ativa para encerrada, mostra o mesmo modal |
| Layout estreito | Largura máxima fixa de 900 px na sala de espera | Usa toda a largura; atletas em 1, 2 ou 3 colunas |
| Cronômetro de sessão encerrada | `end_datetime` gravado com `NOW()` (hora local do MySQL) | Grava em UTC no `/finish` |

#### Rodada de 10/12/2026 (`6585fb7`, `8520418`, `24f2f30`)

**Relato do responsável (10/12):** todos os problemas da rodada de 07/12 foram solucionados, exceto a lista de sensores sem atleta. O painel dizia 5 sensores ouvidos e nenhum sem vínculo, enquanto 4 dos 5 atletas da sala de espera estavam sem sensor (IDs 102 a 105 ouvidos).

**Causa:** o painel escondia todo sensor que o ant-server ligasse a algum atleta de alguma sessão. A consulta no MySQL Workbench mostrou os sensores 102 a 105 com check-in em três sessões antigas ainda `active`: `d3259ab0…` (teste sinal card), `55a6e2ad…` (teste card cinza) e `289ed0a0…` (teste tela 2 e 3 com monitores avulso; só o 102). O ant-server resolve o sensor para a sessão ativa e, por isso, o painel o tratava como vinculado. Essas sessões também recebiam os dados dos sensores. O responsável as encerrou manualmente.

**Correções**
- `LobbyView.jsx` (`24f2f30`): o painel mostra todo sensor ouvido que não está vinculado a um atleta desta sessão. Sensor ligado a outra sessão aparece em cinza, com o texto em uso em outra sessão; sensor livre aparece em amarelo; clicar copia o ID.
- `antService.js` (`6585fb7`) e `websocketServer.js` (`8520418`): sensor ouvido que não está cadastrado chama `onDeviceHeard` e entra na lista `list_devices`. Nenhum dado dele é calculado, gravado nem enviado às telas de monitoramento.

**Sensor cadastrado x apenas ouvido (comportamento do ant-server)**
- O receptor ouve **todo** frequencímetro ANT+ ao alcance. Um ID novo aparece no terminal como New device detected.
- **Monitorado:** `DeviceId` igual a `sensors.serial` de um sensor ativo. Os dados seguem para calorias, zonas, gravação e telas. O ant-server registra os sensores do banco no início e a cada 15 s.
- **Apenas ouvido:** qualquer outro. Antes de 10/12/2026 era ignorado em silêncio; agora aparece na lista da sala de espera.
- Seriais não numéricos (por exemplo `ANT0001`) são ignorados no registro; o log pede para trocar pelo DeviceId real.

**Aluno avulso com frequencímetro próprio**
1. Ao ligar o sensor, o ID aparece no terminal e no painel da sala de espera (amarelo).
2. Não precisa cadastrar antes: digitar o ID no campo do atleta chama `assign-sensor`, que cadastra o sensor se for novo. Clicar no ID do painel copia o número.
3. Em até 15 s o ant-server passa a monitorar o ID e os dados chegam às telas.
4. Só funciona com frequencímetro que transmita ANT+. Modelos só com Bluetooth não aparecem.

**Testes do responsável em 14/12/2026**
- Lista de sensores sem atleta: funcionando (relato geral).
- Frequencímetro que não está no banco: o ID aparece no painel, e depois de vinculado os dados chegam às Telas 2 e 3. Funcionou.
- Sessão encerrada pela sala de espera: a Tela 3 mostra o resumo e o cronômetro não fica em 00:00:00. Funcionou.
- Os itens da rodada de 07/12 (check-in que voltava, calorias, atualização automática, layout) foram relatados como resolvidos em 10/12, sem teste item a item.

**Limites conhecidos**
- Desfazer o check-in pela sala de espera e refazê-lo logo em seguida: a Tela 3 só aceita o atleta de volta cerca de 15 s depois da remoção; a Tela 2 volta em até 5 s.
- O resumo pode demorar até 4 s para aparecer na Tela 3 (consulta a cada 4 s).
- Sessões esquecidas como `active` continuam recebendo dados e prendendo sensores até serem encerradas.
- A Tela 2 depende do ant-server novo; sem reiniciá-lo, ela funciona, mas trata reenvios como leitura nova.
- Atleta que transmite sem check-in fica fora da Tela 3 até a próxima consulta (em geral até 5 s).
- Os cálculos de TRIMP, pontos e calorias não foram alterados; aguardam o documento de fórmulas do responsável (ver Fase 8, etapa 8.0).

## Verificações transversais (não bloqueiam a conclusão)

**Monitoramento em versão mobile, em todos os tenants.** Os testes da Fase 7 foram feitos no notebook, em sua maioria pelo tenant da academia. Falta conferir as Telas 1, 2 e 3 no celular e em cada tipo de tenant e role (academia, coach independente, atleta). Pontos de atenção vistos no código:
- O chip de status da antena na sala de espera consulta `http://localhost:3001/status` com endereço fixo. No celular, `localhost` é o próprio aparelho, então o chip tende a mostrar Antena desconectada. Além disso, o ant-server só libera CORS para `NODUS_ORIGIN` (padrão `http://localhost:3000`) e a rota certa é `/ant/status`.
- O WebSocket usa o hostname da página com a porta 3001 (`ws://[host]:3001/ws/heartrate`). No celular, o ant-server precisa estar acessível nesse endereço, na mesma rede e com a porta liberada no firewall; em produção, passar por HTTPS (`wss`).
- A Tela 3 (`coach.html`) é densa: conferir listas, cards, menu do atleta, gráfico de FC e o modal de resumo em tela estreita.
- A Tela 2 é feita para TV; conferir apenas que abre e não quebra no celular.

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
| Horários da sessão | `scheduled_start` e `scheduled_end` guardam a agenda. `start_datetime` é sobrescrito com a hora real pelo `PUT /start` (UTC); `end_datetime` é gravado em UTC pelo `PUT /finish` desde 07/12/2026 (antes: `NOW()` local). O `GET /api/sessions/[id]` devolve as datas em ISO |
| Cronômetros das Telas 2 e 3 | Desde 05/12/2026 contam a partir de `start_datetime` e não reiniciam com F5. A Tela 3 corrige o relógio do computador pelo cabeçalho `Date` da resposta; a Tela 2, por `serverNow` |
| Gráfico de FC, eixo X | Mostra o tempo decorrido desde a primeira amostra do atleta, porque os `datetime` do MySQL chegam sem fuso e deslocados em 3 h. Melhoria na issue #6 |
| Gráfico de FC, 5000 amostras | A consulta usa `ORDER BY timestamp ASC LIMIT 5000` e devolve as mais antigas; sessões longas travam o gráfico. Issue #6 |
| Sessão ativa por horas | Se a sessão não é encerrada, o ant-server continua gravando nela enquanto os sensores transmitirem (visto em 01/12/2026) e ela segura os sensores: em 10/12/2026 três sessões antigas ativas esconderam os sensores 102 a 105 do painel da sala de espera. As amostras são gravadas com o id da sessão, então sessões diferentes não se misturam |
| Desfazer check-in | Não desvincula o sensor (o recheck reaproveita o mesmo sensor). O ant-server esquece cache e calorias do atleta nessa sessão por meio de `POST /athlete/removed` |
| `autoCheckin` | `UPDATE ... WHERE checked_in = 0`: refaz o check-in de quem ainda está em cache no ant-server. Por isso o cache precisa ser apagado ao desfazer o check-in |
| Painel de sensores | Lista o que o ant-server ouve (`list_devices`) menos o que está vinculado a um atleta desta sessão. `sessionId` preenchido = ligado a outra sessão aberta (cinza); nulo = livre (amarelo) |
| Painel do gráfico | Os cards laterais leem os elementos `[data-v]` dentro de `[data-aid]` da Tela 3. O `coach.html` regravado em 05/12/2026 manteve esses atributos |
| `ui.js` | Solução rápida: um script injetado ajusta ícones e tela cheia sem reescrever `index.html` e `coach.html`. O script continua necessário |
| `coach-summary.js` | Script independente injetado na Tela 3 (como o `coach-chart.js`). Usa os ids `#sum` e `#sumB` do `coach.html`; se mudarem, o script precisa acompanhar |
| `stale.js` | Descontinuado em 05/12/2026: a regra do cinza está em `updateCard` do `index.html`. O arquivo virou só um aviso e pode ser apagado |
| Font Awesome | O CSS e as fontes ficam em `public/monitor/css` e pasta de fontes ao lado. Essas pastas não estão no repositório. As rotas das Telas 2 e 3 apontam o `href` para `/monitor/css/all.css` |
| Zerar calorias | `reset_calories` sem `athleteId` zera todos os atletas; com `sessionId` zera só os da sessão. A Tela 3 passou a enviar o `sessionId` em 05/12/2026 |
| Reenvio de leituras | O ant-server reenvia a última leitura de cada atleta ao conectar e em `reset_all`. Desde 05/12/2026 o reenvio traz `ageMs` e as telas usam a hora real. Issue #4 relatada como resolvida |
| Atleta removido | Marcado como fora da Tela 3 até o walk-in; o ant-server apaga o cache dele. Atleta removido pode ser readicionado pelo walk-in |
| Confirmado sem transmissão | Aparece cinza na Tela 2, igual à Tela 3 |
| Recepcionista | Não inicia nem encerra sessão por enquanto. As permissões futuras dependem da configuração do dono da academia (Fase 13). Não implementar antes |
| Ranking animado da Tela 2 | Fica para a Fase 12 (Gamificação) |
| Configuração da Tela 3 | Salva por navegador; mover para o banco por usuário fica para depois |
| Total de atletas | `GET /api/athletes` devolvia `total: data.length`. Corrigido em `b410833` (confirmado pelo responsável). Os cards Ativos, Inativos e Com sensor ainda contam só a página: issue #5 |

## Backlog herdado da Fase 7

A Fase 7 está concluída. Os itens abaixo ficam para depois e não bloqueiam a Fase 8.

- [ ] Verificação do monitoramento em mobile, em todos os tenants (seção acima).
- [ ] Fechar a issue #4 (relatada como resolvida).
- [ ] Sessões esquecidas como `active`: decidir entre aviso e encerramento automático.
- [ ] Walk-in automático (atleta sem inscrição): decisão de produto.
- [ ] Testar o painel lateral do gráfico de FC e fazer mais testes do gráfico (atletas ao vivo, vários atletas abertos em sequência, sessão encerrada).
- [ ] Confirmar onde ficam `css/all.css` e as fontes no computador do responsável e decidir se entram no Git (verificar a licença do Font Awesome antes). Sem isso, o deploy fica sem ícones (Fase 16).
- [ ] Issue #6: gráfico de FC (eixo de tempo, 5000 amostras, séries extras com botões).
- [ ] Issue #5: cards Ativos, Inativos e Com sensor da tela de atletas.
- [ ] Issue #3: ID do sensor no cadastro do atleta e inventário de sensores da academia.
- [ ] Conferir as fórmulas e os dados da Tela 3 (TRIMP, TRIMP/min, HRR, deriva, tempo nas zonas alvo) contra os valores gravados pelo `/finish`, usando o documento de fórmulas do responsável (Fase 8, etapa 8.0).
- [ ] Fontes de dados para EPOC, MI, ML, PSE e VFC.
- [ ] Salvar a configuração da Tela 3 no banco, por usuário.
- [ ] Mover `ui.js` para dentro dos HTML e trocar o `href` do Font Awesome direto neles.
- [ ] Apagar `public/monitor/stale.js` (descontinuado).
- [ ] Acrescentar no topo do `DEVELOPMENT_PLAN.md` a linha que aponta para `docs/plano/README.md`.
