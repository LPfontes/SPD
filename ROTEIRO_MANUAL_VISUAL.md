# Roteiro de Fluxos de Usuário para Testes e Captura de Prints — Manual Visual do SPD

Este roteiro organiza **todos os fluxos de uso reais do Sistema de Presença Docente (SPD)** em uma sequência lógica de execução, detalhando cada variação de cenário e indicando **exatamente quando tirar cada print** (`[PRINT]`), o nome sugerido do arquivo de imagem e o que deve estar visível no enquadramento.

---

## Preparação do Ambiente para Capturas

- **Resolução recomendada:** `1440×900` ou `1366×768` (zoom do navegador em `100%`, barra de favoritos oculta).
- **Pasta sugerida para os prints:** `docs/manual-prints/` (seguindo a numeração `F01_01_...png` para manter a ordem automática do manual).
- **Dados fictícios sugeridos (para prints limpos e reutilizáveis):**
  - **Colegiado já cadastrado:** `Colegiado de Ciência da Computação`
  - **Colegiado a criar no teste:** `Colegiado de Engenharia de Software`
  - **Docente 1 (sem colegiado):** `Prof. Dr. Carlos Eduardo Lima` | SIAPE `2045101` | `carlos.lima@ufpb.br`
  - **Docente 2 (colegiado já cadastrado):** `Profa. Dra. Ana Beatriz Souza` | SIAPE `2045102` | `ana.souza@ufpb.br`
  - **Docente 3 (colegiado novo):** `Prof. Me. Roberto Alves` | SIAPE `2045103` | `roberto.alves@ufpb.br`
  - **Folha de presença de teste (OCR):** imagem `.png` ou `.jpg` com nomes e assinaturas/marcações de falta (`F` / `FALTA`).

---

## Fluxo 1 — Acesso ao Sistema e Navegação Geral

### 1.1. Acesso via Portal Gateway (Opcional — Ecossistema Integrado)
1. Abrir o endereço do **Portal Gateway** (`https://gateway.vttserver.com.br` ou `http://localhost:4000`).
   - [ ] `[PRINT] F01_01_portal_gateway.png` — Tela inicial do Portal Gateway mostrando os cards de **SPD**, **ED** e **ETS** com status *Online*.
2. Clicar em **Acessar SPD →**.

### 1.2. Tela de Login do SPD (Variações)
- **Variação A — Login com erro (validação):**
  1. Na tela **SPD — Acesso ao Sistema**, digitar credenciais incorretas e clicar em **Entrar**.
  2. [ ] `[PRINT] F01_02_login_erro.png` — Tela de login exibindo a caixa vermelha de alerta de credenciais inválidas.
- **Variação B — Login como Administrador:**
  1. Informar o e-mail/usuário do Administrador e a senha.
  2. [ ] `[PRINT] F01_03_login_preenchido.png` — Formulário preenchido antes do clique em **Entrar**.
  3. Clicar em **Entrar**.
  4. [ ] `[PRINT] F01_04_dashboard_admin_visao_geral.png` — Tela principal do Administrador exibindo o cabeçalho, os 3 indicadores no topo (**Total de Docentes**, **Reuniões Concluídas**, **Docentes em Situação de Risco**) e as 6 abas.

### 1.3. Recursos do Cabeçalho
1. Clicar em **Manual do Usuário** no topo.
   - [ ] `[PRINT] F01_05_modal_manual_usuario.png` — Modal do Manual do Usuário aberto.
2. Fechar o modal e clicar em **Modo Escuro**.
   - [ ] `[PRINT] F01_06_modo_escuro.png` — Interface do sistema no tema escuro (destacar o botão alterado para **Modo Claro**).
3. Voltar para **Modo Claro** para manter padronização visual nos demais prints.

---

## Fluxo 2 — Gestão de Colegiados

**Pré-requisito:** Logado como **Administrador**.

1. Clicar na aba **Colegiados & Docentes**.
   - [ ] `[PRINT] F02_01_aba_colegiados_docentes.png` — Visão inicial da aba com o card **Colegiados** acima e o card **Docentes** abaixo.
2. **Criar Colegiado:**
   - No campo *"Nome do novo colegiado..."*, digitar `Colegiado de Ciência da Computação`.
   - Clicar em **+ Adicionar Colegiado**.
   - [ ] `[PRINT] F02_02_colegiado_criado.png` — Novo colegiado listado na tabela com o contador atualizado (`0 docentes`, `0 reuniões`).
3. **Editar (Renomear) Colegiado:**
   - Clicar em **Editar** na linha de um colegiado, alterar o nome no prompt e confirmar.
   - [ ] `[PRINT] F02_03_colegiado_editado.png` — Tabela exibindo o nome atualizado.
4. **Excluir Colegiado (criar um temporário ex.: `Colegiado Teste` para não apagar o principal):**
   - Clicar em **Excluir** na linha do colegiado temporário.
   - [ ] `[PRINT] F02_04_colegiado_confirmar_exclusao.png` — Caixa de confirmação avisando que docentes vinculados ficarão sem colegiado (não são excluídos).
   - Confirmar a exclusão.

---

## Fluxo 3 — Cadastrar e Gerenciar Docentes (Todas as Variações)

**Pré-requisito:** Logado como **Administrador** → Aba **Colegiados & Docentes**.

### Variação 3A — Cadastrar Docente SEM Colegiado
1. No card **Docentes**, clicar em **+ Novo Docente**.
   - [ ] `[PRINT] F03_01_form_novo_docente_vazio.png` — Card **Cadastrar Novo Docente** aberto com todos os campos visíveis.
2. Preencher:
   - **Nome Completo\*:** `Prof. Dr. Carlos Eduardo Lima`
   - **SIAPE:** `2045101`
   - **Colegiado Vinculado:** manter `(Sem colegiado vinculado)`
   - **E-mail de Acesso (Opcional):** `carlos.lima@ufpb.br`
   - **Senha de Acesso:** deixar em branco *(para demonstrar geração automática)*
   - **Cargo / Perfil:** `Visitante (Docente)`
   - **Status do Usuário:** `Ativo`
   - [ ] `[PRINT] F03_02_docente_sem_colegiado_form.png` — Formulário preenchido com `(Sem colegiado vinculado)` selecionado.
3. Clicar em **Salvar Docente**.
   - [ ] `[PRINT] F03_03_alerta_credenciais_copiar.png` — Faixa de sucesso exibindo **Login**, **Senha** gerada automaticamente e o botão **Copiar senha** + docente aparecendo na tabela sem colegiado vinculado.

### Variação 3B — Cadastrar Docente COM Colegiado Já Cadastrado
1. Clicar em **+ Novo Docente**.
2. Preencher:
   - **Nome Completo\*:** `Profa. Dra. Ana Beatriz Souza`
   - **SIAPE:** `2045102`
   - **Colegiado Vinculado:** selecionar `Colegiado de Ciência da Computação` (já existente)
   - **E-mail de Acesso:** `ana.souza@ufpb.br`
   - **Senha de Acesso:** clicar no botão **Gerar** *(para demonstrar a geração visível de senha de 10 caracteres)*
   - **Cargo / Perfil:** `Visitante (Docente)` | **Status:** `Ativo`
   - [ ] `[PRINT] F03_04_docente_colegiado_existente_form.png` — Formulário com colegiado já cadastrado selecionado e senha gerada pelo botão **Gerar**.
3. Clicar em **Salvar Docente**.
   - [ ] `[PRINT] F03_05_docente_colegiado_existente_salvo.png` — Docente salvo na tabela vinculado ao colegiado, e contador de docentes do colegiado incrementado no card superior.

### Variação 3C — Cadastrar Docente COM Colegiado Ainda NÃO Cadastrado
> Como o seletor de colegiado lista apenas os colegiados cadastrados, o fluxo possui **2 etapas** nesta tela (e também há um atalho inline `+` na tela de Frequência, documentado no Fluxo 5).
1. No card superior **Colegiados**, digitar `Colegiado de Engenharia de Software` e clicar em **+ Adicionar Colegiado**.
   - [ ] `[PRINT] F03_06_criar_novo_colegiado_antes_docente.png` — Novo colegiado sendo adicionado no topo antes de vincular o docente.
2. No card **Docentes**, clicar em **+ Novo Docente**.
3. Preencher `Prof. Me. Roberto Alves` (SIAPE `2045103`), abrir o seletor **Colegiado Vinculado** e selecionar o recém-criado `Colegiado de Engenharia de Software`.
   - [ ] `[PRINT] F03_07_docente_novo_colegiado_selecionado.png` — Dropdown mostrando o novo colegiado recém-criado selecionado no cadastro do docente.
4. Clicar em **Salvar Docente** (anotar a senha gerada de um dos docentes, ex.: Ana Beatriz, para usar no **Fluxo 9**).

### Variação 3D — Editar Docente (Alterar Colegiado, Perfil ou Redefinir Senha / Desativar)
1. Na tabela de docentes, clicar em **Editar** na linha de um docente.
   - [ ] `[PRINT] F03_08_editar_docente_form.png` — Formulário em modo **Editar Dados do Docente** (mostrar o placeholder *"Deixe em branco para manter a atual"* no campo senha e as opções `Visitante (Docente)` / `Administrador` e `Ativo` / `Inativo`).
2. Alterar algum campo (ex.: vincular o docente sem colegiado ao `Colegiado de Ciência da Computação` ou clicar em **Gerar** para redefinir a senha) e clicar em **Salvar Docente**.

### Variação 3E — Buscar, Filtrar e Executar Ações em Massa
1. Digitar um nome ou SIAPE no campo de busca e alternar o filtro de colegiado.
   - [ ] `[PRINT] F03_09_docentes_busca_filtro.png` — Tabela filtrada por colegiado ou termo de busca.
2. Limpar os filtros e marcar as caixas de seleção (checkbox) de 2 ou mais docentes.
   - [ ] `[PRINT] F03_10_acoes_em_massa_barra.png` — Barra de ações em massa visível com o seletor de colegiado de destino (incluindo opção de transferir ou remover vínculo) e botão de exclusão em massa.
3. Selecionar um colegiado de destino e aplicar a transferência em massa (ou desmarcar após o print).

### Variação 3F — Consultar e Editar Histórico Individual de Presenças do Docente
1. Na tabela de docentes (após já existirem reuniões lançadas nos Fluxos 5/6), clicar no botão **Presenças** na linha de um docente.
   - [ ] `[PRINT] F03_11_modal_presencas_docente.png` — Modal com o resumo individual e a lista de reuniões daquele docente, permitindo alterar status/justificativa diretamente na ficha.

---

## Fluxo 4 — Agenda Mensal de Reuniões

**Pré-requisito:** Logado como **Administrador** → Clicar na aba **Agenda**.

1. Visualizar o calendário mensal.
   - [ ] `[PRINT] F04_01_agenda_visao_mensal.png` — Calendário mensal com os controles `<`, **Hoje**, `>`, filtro **Todos os Colegiados**, legenda de status (*Agendada*, *Concluída*, *Cancelada*) e botão **+ Nova Reunião**.
2. **Agendar Nova Reunião (2 formas de abrir):**
   - *Opção A:* Clicar diretamente sobre um dia futuro do calendário *(já preenche a data automaticamente)*.
   - *Opção B:* Clicar no botão **+ Nova Reunião**.
   - Preencher **Colegiado\***, **Nº da Reunião\*** (ex.: `45`), **Tipo\*** (`Ordinária`), **Data (`DD/MM/AAAA`)\***, **Horário** (`14:00`), **Local ou Link** (ex.: `Sala 104 / Google Meet`) e **Pauta / Assuntos**.
   - [ ] `[PRINT] F04_02_modal_agendar_reuniao.png` — Modal **Nova Reunião** preenchido antes de salvar.
   - Clicar em **Agendar Reunião**.
   - [ ] `[PRINT] F04_03_agenda_com_reuniao_agendada.png` — Calendário exibindo a etiqueta da reunião agendada no dia escolhido.
3. **Consultar Detalhes e Opções da Reunião Agendada:**
   - Clicar sobre a etiqueta da reunião no calendário.
   - [ ] `[PRINT] F04_04_modal_detalhes_reuniao.png` — Modal **Detalhes da Reunião** destacando os 3 botões de ação: **Editar Dados**, **Lançar Presenças** e **Excluir Reunião**.
4. **Editar Dados da Reunião:**
   - Clicar em **Editar Dados**, ajustar local/pauta ou status e capturar:
   - [ ] `[PRINT] F04_05_modal_editar_reuniao.png` — Modal de edição da reunião.
   - Salvar ou cancelar.
5. **Atalho "Lançar Presenças" a partir da Agenda:**
   - Abrir novamente os detalhes de uma reunião *Agendada* e clicar em **Lançar Presenças**.
   - *(O sistema redireciona automaticamente para a aba **Cadastrar Frequência** com cabeçalho e docentes do colegiado pré-carregados!)*
   - [ ] `[PRINT] F04_06_lancar_presencas_da_agenda.png` — Tela de chamada pré-carregada a partir da agenda.

---

## Fluxo 5 — Cadastrar Frequência (Lançamento Manual)

**Pré-requisito:** Logado como **Administrador** → Aba **Cadastrar Frequência**.

1. Visualizar os dois cartões de entrada: **Importar Imagem Presença** e **Nova Reunião**.
   - [ ] `[PRINT] F05_01_aba_frequencia_opcoes.png` — Visão inicial da aba com as duas opções lado a lado.
2. Clicar em **+ Nova Reunião** no cartão **Nova Reunião**.
   - [ ] `[PRINT] F05_02_chamada_manual_aberta.png` — Painel **Registro Manual de Reunião e Chamada** com metadados (Nº, Data, Horário 24h, Tipo, Colegiado) e grade de docentes.
3. **Variação — Criar Colegiado Inline sem sair da Chamada:**
   - Clicar no botão **`+`** ao lado do seletor **Colegiado**.
   - [ ] `[PRINT] F05_03_criar_colegiado_inline.png` — Campo inline *"Nome do colegiado..."* e botão **Salvar** abertos dentro da tela de chamada.
   - Fechar ou salvar o colegiado e selecionar `Colegiado de Ciência da Computação`.
4. **Variação — Ordenar a Lista de Chamada:**
   - Clicar nos botões **Nome (A-Z / Z-A)** e **SIAPE (Crescente / Decrescente)** na barra *"Ordenar lista por:"*.
   - [ ] `[PRINT] F05_04_ordenacao_nome_siape.png` — Destacar a barra de ordenação por Nome e SIAPE.
5. **Variação — Lançar os 3 Status de Presença (`PRESENTE`, `FALTA`, `JUSTIFICADA`):**
   - Deixar um docente como `PRESENTE`.
   - Marcar um docente (ex.: Ana Beatriz) como `FALTA`.
   - Marcar outro docente como `JUSTIFICADA` e preencher o campo **Justificativa** ao lado (ex.: `Participação em banca de mestrado`).
   - [ ] `[PRINT] F05_05_status_presenca_falta_justificada.png` — Grade exibindo simultaneamente um `PRESENTE`, uma `FALTA` e uma `JUSTIFICADA` com texto preenchido.
6. **Variação — Adicionar Docente Manualmente na Lista (`+ Adicionar Docente na Lista`):**
   - Clicar em **+ Adicionar Docente na Lista**.
   - *Subvariação 1 (Docente já cadastrado):* Abrir o seletor da nova linha e escolher um docente existente (ex.: de outro colegiado).
   - *Subvariação 2 (Docente ainda NÃO cadastrado):* Abrir o seletor da nova linha e escolher **`+ Cadastrar novo docente...`** → digitar nome e SIAPE e clicar em **`+ Cadastrar`**.
   - [ ] `[PRINT] F05_06_adicionar_novo_docente_na_chamada.png` — Linha destacada em amarelo com a opção de criar novo docente inline na chamada e botão **`+ Cadastrar`**.
   - *(Opcional)* Demonstrar o botão **Remover** na coluna Ação.
7. Clicar em **Confirmar e Salvar Presenças**.
   - [ ] `[PRINT] F05_07_chamada_salva_sucesso.png` — Confirmação de gravação e atualização dos indicadores no topo.

---

## Fluxo 6 — Cadastrar Frequência via OCR (Leitura Automática de Folha)

**Pré-requisito:** Logado como **Administrador** → Aba **Cadastrar Frequência** + ter uma imagem/foto de folha de presença pronta.

1. No card **Importar Imagem Presença**, clicar em **Selecionar e Processar Imagem** (ou arrastar a folha escaneada para a área de upload).
   - [ ] `[PRINT] F06_01_ocr_processando.png` *(opcional)* — Mensagem *"Analisando cabeçalho e docentes na ata..."*.
2. Aguardar a abertura do painel **Conferência da Folha Lida** em visão dividida (*Split View*).
   - [ ] `[PRINT] F06_02_ocr_split_view.png` — Tela dividida com **Documento Original** à esquerda (botões `-`, `100%`, `+`, `Reset`) e **Metadados + Tabela de Chamada** à direita.
3. **Variação — Zoom no Documento Original:**
   - Clicar em **`+`** para ampliar a imagem (ex.: `150%`) para conferir assinaturas/marcações `F` ou `FALTA`.
   - [ ] `[PRINT] F06_03_ocr_zoom_documento.png` — Documento ampliado no painel esquerdo.
4. **Variação — Tratamento de Docente Não Encontrado (Linha Amarela):**
   - Localizar uma linha destacada em amarelo (nome lido com variação ou docente novo).
   - *Opção A (Vincular a existente):* Mostrar o dropdown *"Ou vincular a docente já cadastrado..."*.
   - *Opção B (Cadastrar na hora):* Conferir nome/SIAPE e clicar em **`+ Cadastrar`**.
   - [ ] `[PRINT] F06_04_ocr_docente_nao_encontrado.png` — Destaque da linha amarela com campo editável, dropdown de vínculo e botão **`+ Cadastrar`**.
5. Conferir metadados (Nº, Data, Horário, Tipo, Colegiado) e clicar em **Confirmar e Salvar Presenças**.

---

## Fluxo 7 — Histórico de Presenças (Aba Presenças)

**Pré-requisito:** Logado como **Administrador** → Aba **Presenças** (com pelo menos uma reunião manual e uma via OCR salvas).

1. Visualizar a tabela **Histórico de Reuniões**.
   - [ ] `[PRINT] F07_01_historico_reunioes.png` — Tabela mostrando colunas *Reunião*, *Tipo*, *Data*, *Status*, *Presentes* (`X / Y`) e botões **Editar**, **Imagem** (na reunião OCR), **Ata**, **Excluir**.
2. **Editar Presenças de uma Reunião Já Salva:**
   - Clicar em **Editar** em uma reunião concluída.
   - [ ] `[PRINT] F07_02_modal_editar_presencas_reuniao.png` — Modal com lista de docentes da reunião, seletores de status e justificativas.
   - Alterar um status (ex.: `PRESENTE` → `FALTA`) e salvar.
3. **Visualizar Folha Original (OCR) e Ata:**
   - Clicar em **Imagem** na reunião importada via OCR para mostrar a folha escaneada em nova aba.
   - [ ] `[PRINT] F07_03_visualizar_imagem_folha.png` — Imagem original da folha de presença aberta.
   - Clicar em **Ata** para mostrar a pauta/deliberações da reunião.

---

## Fluxo 8 — Relatórios Consolidados, Alertas de Risco e Exportação

**Pré-requisito:** Logado como **Administrador** → Aba **Relatórios** *(ideal ter docentes em 3 situações: `Regular`, `Atenção` com 1 falta, e `Alerta Punição` com 2 faltas consecutivas ou 3 faltas no histórico)*.

1. Abrir a aba **Relatórios**.
   - [ ] `[PRINT] F08_01_relatorio_consolidado_geral.png` — Tabela analítica completa mostrando os badges **Regular**, **Atenção** e **Alerta Punição**, além da coluna *Consecutivas* e *Assiduidade (%)*.
2. **Variação — Filtrar por Colegiado e por Período:**
   - Selecionar um colegiado em **Colegiado:**, preencher **Data Início (`DD/MM/AAAA`)** e **Data Fim (`DD/MM/AAAA`)** e clicar em **Filtrar Período**.
   - [ ] `[PRINT] F08_02_relatorio_filtrado_periodo.png` — Tabela recalculada para o colegiado e intervalo de datas informados.
3. **Variação — Exportar Relatório (CSV e PDF):**
   - Clicar em **Baixar CSV (Excel)** (mostrar o arquivo baixado ou destaque nos botões).
   - Clicar em **Baixar PDF / Imprimir**.
   - [ ] `[PRINT] F08_03_relatorio_pdf_preview.png` — Pré-visualização de impressão / PDF formatado pronto para salvar.

---

## Fluxo 9 — Jornada do Docente / Visitante (`VISITANTE`)

**Pré-requisito:** Ter anotado o **SIAPE** (ou **e-mail**) e a **senha** de um docente cadastrado que possua pelo menos **1 falta não justificada** (e, idealmente, 2 faltas consecutivas para exibir o alerta preventivo) e **1 reunião futura agendada**.

1. Clicar em **Sair** no cabeçalho do Administrador.
2. **Login como Docente (via SIAPE ou E-mail):**
   - Informar o SIAPE (ex.: `2045102`) e a senha do docente → clicar em **Entrar**.
   - [ ] `[PRINT] F09_01_docente_minhas_faltas_visao_geral.png` — Painel do docente com as 2 abas (**Minhas Faltas** e **Próximas Reuniões**), os 4 cards de resumo (**Minhas Presenças**, **Minhas Faltas**, **Faltas Consecutivas**, **Taxa de Assiduidade**), botões **Baixar CSV** / **Baixar PDF / Imprimir** e tabela **Histórico Individual por Reunião**.
   - *(Se o docente tiver ≥ 2 faltas consecutivas)* destacar no print a faixa amarela **"Atenção: Você atingiu 2 faltas consecutivas..."**.
3. **Solicitar Justificativa de Falta:**
   - Na tabela, localizar uma reunião com badge `FALTA NÃO JUSTIFICADA` e clicar em **Justificar Falta**.
   - [ ] `[PRINT] F09_02_docente_modal_justificar_falta.png` — Modal **Justificar Falta** com o motivo preenchido (ex.: `Atestado médico odontológico — protocolo 1234/2026`).
   - Clicar em **Enviar para Validação**.
   - [ ] `[PRINT] F09_03_docente_aguardando_validacao.png` — Tabela atualizada exibindo o badge `AGUARDANDO VALIDAÇÃO` na coluna *Justificativa Registrada* e o botão alterado para **Alterar Justificativa**.
4. **Exportar Relatório Individual:**
   - Clicar em **Baixar PDF / Imprimir** no painel do docente.
   - [ ] `[PRINT] F09_04_docente_pdf_individual.png` — Pré-visualização do extrato individual de assiduidade do docente.
5. **Consultar Próximas Reuniões:**
   - Clicar na aba **Próximas Reuniões**.
   - [ ] `[PRINT] F09_05_docente_proximas_reunioes.png` — Tabela **Próximas Reuniões Marcadas do Colegiado** com data, horário, tipo, local/link e pauta.
6. Clicar em **Sair**.

---

## Fluxo 10 — Validação de Justificativas e Auditoria de Acessos (Administrador)

**Pré-requisito:** Logar novamente como **Administrador** após o docente ter feito login e enviado justificativa no Fluxo 9.

1. **Quadro de Avisos — Justificativas Pendentes no Topo:**
   - Logo após o login como Administrador, observar o card de aviso acima das abas.
   - [ ] `[PRINT] F10_01_admin_aviso_justificativa_pendente.png` — Card de justificativa pendente mostrando docente, SIAPE, reunião, texto do motivo e os botões **Aprovar** e **Rejeitar**.
2. **Variação A — Aprovar Justificativa:**
   - Clicar em **Aprovar**.
   - *(Opcional)* Logar rapidamente como o docente ou abrir a ficha dele em **Colegiados & Docentes → Presenças** para mostrar o status alterado para `FALTA JUSTIFICADA` e a taxa de assiduidade recalculada.
   - [ ] `[PRINT] F10_04_docente_reflexo_validacao.png` — Reflexo da aprovação (`FALTA JUSTIFICADA`) e eventual rejeição (`REJEITADA`) no painel do docente.
3. **Variação B — Rejeitar Justificativa (se houver uma segunda solicitação):**
   - Clicar em **Rejeitar** no quadro de avisos.
   - *(Na tela do docente aparece o badge `REJEITADA` e a falta continua contabilizada.)*
4. **Aba Acessos & Justificativas (Auditoria):**
   - Clicar na aba **Acessos & Justificativas**.
   - [ ] `[PRINT] F10_03_auditoria_visao_geral.png` — Cards de resumo (*Acessos Registrados (Login)*, *Justificativas Enviadas*, *Justificativas Pendentes*) e tabela unificada com badges `ACESSO` / `JUSTIFICATIVA` e `REGISTRADO` / `APROVADA` / `REJEITADA` / `PENDENTE`.
   - **Variação de Filtros:** Alterar **Tipo de Registro** (`Acessos ao Sistema (Login)` ou `Justificativas de Falta`) e digitar o nome do docente na busca.
   - [ ] `[PRINT] F10_04_auditoria_filtrada.png` — Tabela de auditoria filtrada.

---

## Checklist Resumido de Prints (Total: 53 capturas sugeridas)

| Módulo | Qtd. Prints | Faixa de Arquivos |
| :--- | :---: | :--- |
| 1. Acesso, Gateway e Cabeçalho | 6 | `F01_01` a `F01_06` |
| 2. Gestão de Colegiados | 4 | `F02_01` a `F02_04` |
| 3. Gestão de Docentes (todas as variações) | 11 | `F03_01` a `F03_11` |
| 4. Agenda Mensal de Reuniões | 6 | `F04_01` a `F04_06` |
| 5. Frequência — Lançamento Manual | 7 | `F05_01` a `F05_07` |
| 6. Frequência — Leitura via OCR | 4 | `F06_01` a `F06_04` |
| 7. Histórico de Presenças | 3 | `F07_01` a `F07_03` |
| 8. Relatórios e Exportação (CSV/PDF) | 3 | `F08_01` a `F08_03` |
| 9. Jornada do Docente / Visitante | 5 | `F09_01` a `F09_05` |
| 10. Validação de Justificativas e Auditoria | 4 | `F10_01` a `F10_04` |
