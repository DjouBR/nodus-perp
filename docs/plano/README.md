# NODUS — Plano de Desenvolvimento (índice)

> Última atualização: 14/12/2026

## Como a documentação está organizada

| Arquivo | Conteúdo | Situação |
|---|---|---|
| `DEVELOPMENT_PLAN.md` (raiz) | Fases 1 a 6, Fase 7 até 03/04/2026 e fases futuras 8 a 16 | **Histórico.** Não editar. As seções 7.4 e 7.5 dele estão desatualizadas e a lista da Fase 8 foi substituída por `fase-08-prescricao.md` |
| `docs/plano/fase-07-monitoramento.md` | Fase 7 completa (ANT+, Lobby, Tela 2, Tela 3) | **Concluída em 14/12/2026.** Só receber correções |
| `docs/plano/fase-08-prescricao.md` | Escopo da Fase 8 (prescrição de treino) | **Vivo.** Proposta aguardando aprovação do escopo |
| `docs/plano/convencoes.md` | Convenções do projeto, padrões, rotas por role, arquitetura ANT+ | **Vivo.** Atualizar quando uma regra mudar |
| `docs/plano/README.md` | Este índice, regras de atualização e issues abertas | **Vivo** |

## Regras de atualização

1. Um arquivo por fase em `docs/plano/fase-NN-nome.md`. Cada arquivo fica abaixo de 30 mil caracteres, para sempre poder ser lido e regravado por inteiro sem cortes.
2. Ao concluir uma entrega, regravar o arquivo da fase: marcar o item, anotar a data e o commit (SHA curto) e mover o que sobrar para Pendências.
3. Decisões e descobertas vão na tabela de decisões da fase, com a causa e a solução.
4. Trabalho adiado vira issue no GitHub e é listado na tabela de issues abaixo.
5. Quando uma fase nova começar, criar o arquivo dela e adicionar uma linha na tabela de fases.
6. Pendência: acrescentar no topo do `DEVELOPMENT_PLAN.md` uma linha apontando para este índice. Isso exige regravar o arquivo inteiro e ainda não foi feito.
7. Separar sempre o que o responsável **testou** do que foi apenas **commitado**. Nada entra como concluído sem teste dele.

## Fases

| Fase | Tema | Situação | Onde está |
|---|---|---|---|
| 1 a 6 | Fundação, navegação, atletas, coaches, dashboards, sessões | Concluídas | `DEVELOPMENT_PLAN.md` |
| 4.3 | LGPD: pending deletion e notificações | Pendente | `DEVELOPMENT_PLAN.md` |
| 5.1 / 5.2 | Upload de avatar; dashboard customizável | Pendentes | `DEVELOPMENT_PLAN.md` |
| 7 | Monitoramento ANT+ em tempo real | **Concluída em 14/12/2026** | `fase-07-monitoramento.md` |
| 8 | Prescrição de treino | **Em planejamento** (escopo proposto em 14/12/2026) | `fase-08-prescricao.md` |
| 9 a 16 | Financeiro, PWA, OAuth, gamificação (12), permissões (13), relatórios, páginas por role, deploy | Pendentes | `DEVELOPMENT_PLAN.md` |

## Verificações transversais (valem para todas as fases)

- **Monitoramento em versão mobile, em todos os tenants.** Os testes da Fase 7 foram feitos no notebook, em sua maioria pelo tenant da academia. Falta conferir as Telas 1, 2 e 3 no celular e em cada tipo de tenant e role (academia, coach independente, atleta). Pontos de atenção estão em `fase-07-monitoramento.md`, seção Verificações transversais. Não impede o início da Fase 8.

## Issues abertas

| # | Assunto | Resumo |
|---|---|---|
| 3 | Sensores | ID do sensor no cadastro do atleta; inventário de sensores da academia para o dropdown do Lobby |
| 4 | ant-server | Reenvio de leituras antigas fazia o card voltar a ficar verde nas Telas 2 e 3. Correção (`ageMs`) entregue em 05/12/2026 e relatada como resolvida em 10 e 14/12/2026; pode ser fechada |
| 5 | Tela de atletas | Cards Ativos, Inativos e Com sensor contam só a página atual (o total e o rodapé já foram corrigidos) |
| 6 | Gráfico de FC | Eixo de tempo com horário real, limite de 5000 amostras (hoje o gráfico trava) e séries extras com botões liga/desliga (%FCMáx, TRIMP, kcal) |

## Observações sem issue

- **Sessões esquecidas como ativas:** sessões que ficam `active` continuam recebendo dados e prendendo sensores. Decidir entre aviso e encerramento automático (backlog da Fase 7).
- **Walk-in automático:** decidir o que fazer com atleta que transmite sem inscrição (backlog da Fase 7).
- **Recepcionista:** hoje não inicia nem encerra sessão. Quando as permissões forem configuráveis pelo dono da academia (Fase 13), isso pode ser liberado. Não implementar antes.
- **Ranking animado da Tela 2:** fica para a Fase 12 (Gamificação).
- **Documento de fórmulas:** o responsável está preparando um documento com fórmulas, variáveis, referências bibliográficas e cálculos (inclui pré e pós-treino, ACWR e medidas de carga). Ele alimenta o módulo de métricas (etapa 8.0) e não bloqueou a Fase 7.
