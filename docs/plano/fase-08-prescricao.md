# FASE 8 — Prescrição de Treino

> Última atualização: 14/12/2026 — **escopo em definição. Nada desta fase foi implementado.** As decisões do responsável estão registradas; o modelo de dados abaixo é uma proposta para aprovação.

Objetivo: o treinador monta a prescrição (planejamento opcional, treinos, blocos e exercícios, com metas de FC), atribui a prescrição a atletas, turmas ou sessões e acompanha a carga (ACWR) a partir do que o monitoramento da Fase 7 já grava. O atleta pode registrar o que executou, inclusive treinos avulsos.

## Decisões do responsável

| # | Tema | Decisão | Data |
|---|---|---|---|
| 1 | Quem prescreve | `coach` (independente), `academy_coach` e `tenant_admin`. Só o treinador prescreve | 14/12 |
| 2 | Biblioteca de exercícios | Precisa ser criada. Origem recomendada: importar um conjunto de dados aberto para o nosso banco (ver análise abaixo) | 14/12 |
| 3 | Meta de zona de FC | Escolha do treinador: por sessão, por bloco, por exercício etc. | 14/12 |
| 4 | Pré e pós-treino | PSE, PSR, questionários WBS e ASRM, sono, dor e outras variáveis. Parte delas estará no documento de fórmulas | 14/12 |
| 5 | ACWR | Média móvel (RA) ou EWMA. A medida de carga é personalizável pelo treinador ou pela academia. Definição no documento de fórmulas | 14/12 |
| 6 | Referências visuais | O responsável envia depois. Esboços criados a partir de pesquisa são bem-vindos | 14/12 |
| 7 | Alvo da prescrição | Individual (um atleta), por turma (por exemplo, Spinning das 18h) ou por sessão (treino avulso ou especial, como feriado). O mesmo treino pode ir para vários atletas ao mesmo tempo | 14/12 |
| 8 | Periodização | Macro, meso e microciclos são **opcionais**. O treinador pode prescrever treinos soltos e decide se usa periodização | 14/12 |
| 9 | Registro pelo atleta | O atleta pode registrar o que executou. O treinador define se o registro é obrigatório. O atleta também pode registrar treino avulso que não estava previsto (corrida de domingo, musculação na academia do hotel): tipo de treino, modalidade, duração, PSE, carga, séries, repetições etc. | 14/12 |
| 10 | Tela 3 | Pode comparar a FC ao vivo com a meta prescrita. É uma opção que o treinador liga ou desliga | 14/12 |

## O que já existe no código (lido em 14/12/2026)

| Item | Situação |
|---|---|
| `training_sessions` | Sessão agendada. Tem `session_type_id`, `coach_id`, `tenant_id` (**nulo** para coach independente), meta de zona da sessão (`target_zone_min`, `target_zone_max`) e campos de recorrência (`recurrence_group_id`, `recurrence_rule`, `recurrence_end_date`) |
| **Turma** | **Não existe como entidade.** Hoje uma turma é a série de sessões que compartilham o mesmo `recurrence_group_id` (mais o tipo de sessão). Quem participa vem do check-in em `session_athletes`, não de uma matrícula fixa |
| `session_types` | Tipos de sessão por tenant (nome, cor, ícone) |
| `session_athletes` | Presença e agregados por atleta e sessão: FC, calorias, TRIMP, TRIMP Edwards, pontos e tempo por zona |
| `session_hr_series` | FC a cada ~5 s por atleta e sessão, com `hr_zone`, `calories_acc` e `block_type` (hoje sempre nulo). Permite recalcular métricas de sessões antigas |
| `daily_logs` | Bem-estar diário, escala 1 a 5, mais HRV, FC de repouso, horas de sono e peso. **Não** tem PSE, PSR, WBS nem ASRM, e é diário, não por sessão |
| `weekly_indices` | Semanal: TRIMP semanal e crônico, ACWR, ATL, CTL, TSB. Pensado para um cron diário que ainda não existe. **Sem** escolha de método (RA ou EWMA) nem de medida de carga |
| `physical_assessments` | Avaliações físicas periódicas |
| Exercícios, planos, prescrições, registros do atleta | **Não existem tabelas.** Tudo isso é novo |

## Modelo de dados proposto (para aprovação)

Todas as tabelas novas carregam `tenant_id` (nulo para coach independente, como em `training_sessions`) e `owner_id` (o treinador dono).

| Tabela | Para que serve | Campos principais |
|---|---|---|
| `exercises` | Biblioteca. Escopo global, do tenant ou do treinador | nome (pt e en), categoria, modalidade, músculos, equipamento, instruções, `source`, `external_id`, `license` |
| `training_plans` | Periodização **opcional**: macro, meso ou micro, com hierarquia | `level`, `parent_id` (nulo), nome, `start_date`, `end_date`, objetivo |
| `workouts` | O treino prescrito | nome, modalidade, `session_type_id` (opcional), duração, `plan_id` (opcional), meta de zona no nível do treino (opcional), `log_required` (o treinador define se o registro do atleta é obrigatório) |
| `workout_blocks` | Blocos do treino (aquecimento, principal, volta à calma, personalizado) | posição, tipo (alimenta `session_hr_series.block_type`), duração, meta de zona do bloco (opcional) |
| `workout_exercises` | Exercícios dentro do bloco | posição, `exercise_id`, séries, repetições, carga, descanso, duração, meta de zona do exercício (opcional), notas |
| `workout_assignments` | A quem o treino vai. Um treino tem várias atribuições | `target_type` = `athlete`, `class` ou `session`; `athlete_id`, `recurrence_group_id` (turma) ou `session_id`; data ou período; `log_required` próprio (opcional) |
| `workout_logs` | O que o atleta executou, previsto ou avulso | `assignment_id` (nulo = avulso), `session_id` (opcional), data, modalidade, tipo de treino, duração, PSE, notas |
| `workout_log_sets` | Séries executadas | log, exercício (da biblioteca ou texto livre), número da série, repetições, carga |
| `session_wellness` | Pré e pós-treino por sessão ou por registro | fase (pré ou pós), PSE, PSR, WBS, ASRM, sono, dor etc. Os campos finais dependem do documento de fórmulas |
| `metric_settings` | Configuração de métricas por academia ou por treinador | medida de carga, método do ACWR (RA ou EWMA), parâmetros |

A meta de zona pode estar no treino, no bloco ou no exercício. Vale a mais específica que estiver preenchida.

## Regras propostas

- **Precedência quando um atleta tem mais de uma prescrição na mesma sessão:** individual, depois sessão, depois turma. A mais específica vence.
- **Atleta sem vínculo com turma:** vê só o que foi atribuído a ele ou à sessão em que fez check-in.
- **Treino avulso do atleta:** guardado no `workout_logs` sem `assignment_id`; o treinador do atleta pode ver. Atleta independente (sem treinador) vê só os próprios registros.
- **Isolamento:** o treinador só vê e prescreve para atletas do seu tenant ou vinculados a ele, como no restante do sistema.

## Etapas propostas

| Etapa | Entrega | Depende de |
|---|---|---|
| 8.0 | Módulo único de métricas (TRIMP, pontos, calorias, medida de carga, método do ACWR) com escolha por academia ou treinador. Usado pelo ant-server e pelas rotas do Next | Documento de fórmulas |
| 8.1 | Migrations do modelo de dados acima | Aprovação do modelo |
| 8.2 | Biblioteca de exercícios: carga inicial, cadastro próprio do tenant ou treinador, busca e filtros | 8.1 |
| 8.3 | Prescrição: CRUD de treino com blocos e exercícios e meta de zona no nível escolhido | 8.1, 8.2 |
| 8.4 | Atribuição a atleta, turma ou sessão; visão do atleta (o que fazer hoje) | 8.3 |
| 8.5 | Registro do atleta: execução do treino previsto e treino avulso | 8.4 |
| 8.6 | Meta na Tela 3: opção do treinador de comparar a FC ao vivo com a meta | 8.4 |
| 8.7 | Pré e pós-treino (PSE, PSR, WBS, ASRM, sono, dor) | 8.1 e o documento de fórmulas |
| 8.8 | ACWR (RA ou EWMA) com cron diário e cards nos dashboards | 8.0 |
| 8.9 | Planejamento periodizado em `/planning` (macro, meso e microciclos opcionais) | 8.3 |

As etapas 8.0, 8.7 e 8.8 só andam depois do documento de fórmulas; as demais não dependem dele.

## Biblioteca de exercícios: de onde vem

| Opção | Implicações |
|---|---|
| **A. Importar um conjunto de dados aberto para o nosso banco (recomendada)** | Sem dependência em produção, sem limite de requisições e sem custo. O `free-exercise-db` tem mais de 800 exercícios em JSON com os dados em domínio público (Unlicense); as **imagens não estão cobertas** pela licença. Os dados vêm em inglês, então é preciso traduzir |
| **B. API externa em tempo de execução** | Depende de terceiro: o `exercisedb.dev` saiu do ar em 2026, segundo relato de usuário; a ExerciseDB pela RapidAPI e o WorkoutX têm planos gratuitos muito limitados. Cada tela da biblioteca consumiria cota, e uma mudança de preço ou de licença quebraria a prescrição |
| **C. wger** | Projeto aberto com API REST e banco de exercícios mantido pela comunidade e traduzido. O código é AGPL-3.0; a licença dos dados de exercícios deve ser conferida antes de copiar |
| **MCP** | MCP serve para assistentes de IA e ferramentas de desenvolvimento, não para o app em produção. Ajudaria a pesquisar e curar a lista durante o desenvolvimento, mas o app continuaria precisando de uma base própria |

Independentemente da origem, a tabela de exercícios deve ser nossa: o treinador precisa cadastrar exercícios próprios, editar descrições e traduzir. Guardar em cada exercício a origem, o id externo e a licença. Não copiar imagens sem licença clara.

## Decisões ainda abertas

1. **Turma:** hoje é a série de sessões com o mesmo `recurrence_group_id`. Basta isso, ou é preciso uma entidade turma com alunos matriculados (por exemplo, para atribuir o treino aos alunos da turma mesmo antes do check-in)?
2. **Precedência:** a regra individual, depois sessão, depois turma está de acordo?
3. **Bloco atual na Tela 3:** para comparar a FC com a meta do bloco, o bloco atual é definido pelo tempo decorrido ou o treinador avança o bloco manualmente?
4. **Obrigatoriedade do registro:** definida por treino, por atribuição ou nos dois (a atribuição sobrescreve o treino)? Qual o padrão?
5. **Registro avulso:** quais campos são obrigatórios (modalidade, duração, PSE) e quais são opcionais? A lista de modalidades vem dos tipos de sessão do tenant ou é uma lista própria?
6. **Pré e pós-treino:** quais questionários e campos entram no 8.7. Depende do documento de fórmulas.
7. **ACWR:** medida de carga e método por academia, por treinador ou por atleta. Depende do documento de fórmulas.
8. **Biblioteca:** português obrigatório? Haverá mídia (imagem ou vídeo)? Quem pode editar a lista compartilhada?

## Verificações que valem para esta fase

- Telas novas devem funcionar no celular, em todos os tenants e roles (ver README, verificações transversais). O registro de treino avulso é pensado para uso no celular.
- Cada tabela nova segue as regras de isolamento por role do plano.
- Datas de sessão e de plano: seguir as convenções de fuso do projeto (ver decisões da Fase 7 sobre `start_datetime` e `end_datetime` em UTC).
