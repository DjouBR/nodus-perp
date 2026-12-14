# FASE 8 — Prescrição de Treino

> Última atualização: 14/12/2026 — **escopo proposto, aguardando aprovação. Nada desta fase foi implementado.**

Objetivo: o treinador monta a prescrição (planejamento, treinos, blocos e exercícios, com metas de FC), vincula a prescrição a atletas e sessões e acompanha a carga (ACWR) a partir do que o monitoramento da Fase 7 já grava.

## Decisões do responsável (14/12/2026)

| # | Tema | Decisão |
|---|---|---|
| 1 | Quem prescreve | `coach` (independente), `academy_coach` e `tenant_admin` |
| 2 | Biblioteca de exercícios | Precisa ser criada. O responsável vai procurar listas online; a análise de origem está abaixo |
| 3 | Meta de zona de FC | Escolha do treinador: por sessão, por bloco, por exercício etc. |
| 4 | Pré e pós-treino | PSE, PSR, questionários WBS e ASRM, sono, dor e outras variáveis. Parte delas estará no documento de fórmulas |
| 5 | ACWR | Média móvel (RA) ou EWMA. A medida de carga é personalizável pelo treinador ou pela academia. Definição no documento de fórmulas |
| 6 | Referências visuais | O responsável envia depois. Esboços criados a partir de pesquisa são bem-vindos |

## O que já existe no código (lido em 14/12/2026)

| Item | Situação |
|---|---|
| `session_hr_series` | FC a cada ~5 s por atleta e sessão, com `hr_zone`, `calories_acc` e `block_type` (aquecimento, principal, volta à calma; hoje sempre nulo). Permite recalcular métricas de sessões antigas |
| `session_athletes` | Agregados por sessão: FC média, máxima e mínima, calorias, TRIMP, TRIMP Edwards, pontos e tempo por zona |
| `training_sessions` | Já tem meta de zona (`target_zone_min`, `target_zone_max`) usada pela Tela 3 |
| `daily_logs` | Bem-estar diário, escala 1 a 5: bem-estar, sono, fadiga, dor, estresse, mais HRV, FC de repouso, horas de sono e peso. **Não** tem PSE, PSR, WBS nem ASRM, e é diário, não por sessão |
| `weekly_indices` | Semanal: TRIMP semanal e crônico, ACWR, ATL, CTL, TSB. Pensado para um cron diário que ainda não existe. **Sem** escolha de método (RA ou EWMA) nem de medida de carga |
| `physical_assessments` | Avaliações físicas periódicas (peso, gordura, VO2máx, FC máxima medida) |
| Exercícios, planos, prescrições | **Não existem tabelas.** Tudo isso é novo |

## Etapas propostas

| Etapa | Entrega | Depende de |
|---|---|---|
| 8.0 | Módulo único de métricas (TRIMP, pontos, calorias, medida de carga, método do ACWR) com escolha por academia ou treinador. Usado pelo ant-server e pelas rotas do Next | Documento de fórmulas |
| 8.1 | Modelo de dados e migrations: biblioteca de exercícios, planos, treinos, blocos, exercícios prescritos, atribuições, registros de pré e pós-treino por sessão, configuração de métricas | Aprovação do escopo |
| 8.2 | Biblioteca de exercícios: carga inicial, cadastro próprio do tenant ou treinador, busca e filtros | 8.1 |
| 8.3 | Prescrição: CRUD de treino com blocos e exercícios (séries, repetições, carga, descanso) e meta de zona de FC no nível escolhido | 8.1, 8.2 |
| 8.4 | Vínculo com atleta e sessão; visão do atleta (o que fazer hoje); opção de a Tela 3 mostrar a meta ao lado da FC ao vivo | 8.3 |
| 8.5 | Pré e pós-treino: questionários e escalas vinculados à sessão | 8.1 e o documento de fórmulas |
| 8.6 | ACWR (RA ou EWMA) com cron diário e cards nos dashboards | 8.0 |
| 8.7 | Planejamento periodizado em `/planning` (macro, meso e microciclos) | 8.3 |

A ordem é uma proposta. As etapas 8.0 e 8.6 só andam depois do documento de fórmulas; as demais não dependem dele.

## Biblioteca de exercícios: de onde vem

| Opção | Implicações |
|---|---|
| **A. Importar um conjunto de dados aberto para o nosso banco (recomendada)** | Sem dependência em produção, sem limite de requisições e sem custo. O `free-exercise-db` tem mais de 800 exercícios em JSON com os dados em domínio público (Unlicense); as **imagens não estão cobertas** pela licença. Os dados vêm em inglês, então é preciso traduzir |
| **B. API externa em tempo de execução** | Depende de terceiro: o `exercisedb.dev` saiu do ar em 2026, segundo relato de usuário; a ExerciseDB pela RapidAPI tem plano gratuito muito limitado; o WorkoutX tem plano gratuito de 500 requisições por mês. Cada tela da biblioteca consumiria cota, e uma mudança de preço ou de licença quebraria a prescrição |
| **C. wger** | Projeto aberto com API REST e banco de exercícios mantido pela comunidade e traduzido. O código é AGPL-3.0; a licença dos dados de exercícios deve ser conferida antes de copiar |
| **MCP** | MCP serve para assistentes de IA e ferramentas de desenvolvimento, não para o app em produção. Alguns provedores oferecem um servidor MCP; ele ajudaria a pesquisar e curar a lista durante o desenvolvimento, mas o app em produção continuaria precisando de uma base própria |

Independentemente da origem, a tabela de exercícios deve ser nossa: o treinador precisa cadastrar exercícios próprios, editar descrições e traduzir. Guardar em cada exercício a origem, o id externo e a licença. Não copiar imagens sem licença clara; mídia própria ou enviada pelo treinador entra depois.

## Decisões ainda abertas

1. Prescrição individual, por turma ou por sessão? Um treino pode ser atribuído a vários atletas ao mesmo tempo?
2. Níveis da periodização: macro, meso e microciclos são obrigatórios ou o treinador pode prescrever treinos soltos?
3. A Tela 3 deve comparar a FC ao vivo com a meta prescrita? Em qual nível (sessão, bloco, exercício)?
4. Quais questionários entram no 8.5 e quais campos cada um tem (PSE, PSR, WBS, ASRM, sono, dor): depende do documento de fórmulas.
5. Medida de carga do ACWR e método (RA ou EWMA): configuração por academia, por treinador ou por atleta?
6. Biblioteca: idioma (português obrigatório?), se haverá mídia (imagem ou vídeo) e quem pode editar a lista compartilhada.
7. O atleta registra a execução (cargas realizadas, séries feitas) ou só o treinador prescreve? Isso muda o modelo de dados.

## Verificações que valem para esta fase

- Telas novas devem funcionar no celular, em todos os tenants e roles (ver README, verificações transversais).
- Cada tabela nova carrega `tenant_id` e segue as regras de isolamento por role do plano.
- Datas de sessão e de plano: seguir as convenções de fuso do projeto (ver decisões da Fase 7 sobre `start_datetime` e `end_datetime` em UTC).
