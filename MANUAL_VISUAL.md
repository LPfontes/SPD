# Manual Visual do Usuário — SPD (Sistema de Presença Docente)

**Gestão de Assiduidade de Colegiado • UFPB**

Guia passo a passo ilustrado com capturas reais de todas as telas, variações de fluxo e perfis de acesso (**Administrador** e **Docente / Visitante**).

---

## Sumário

1. [Acesso ao Sistema e Navegação Geral](#1-acesso-ao-sistema-e-navegação-geral)
2. [Gestão de Colegiados](#2-gestão-de-colegiados)
3. [Cadastrar e Gerenciar Docentes (Todas as Variações)](#3-cadastrar-e-gerenciar-docentes-todas-as-variações)
4. [Agenda Mensal de Reuniões](#4-agenda-mensal-de-reuniões)
5. [Cadastrar Frequência — Lançamento Manual](#5-cadastrar-frequência--lançamento-manual)
6. [Cadastrar Frequência — Leitura Automática via OCR](#6-cadastrar-frequência--leitura-automática-via-ocr)
7. [Histórico de Presenças (Aba Presenças)](#7-histórico-de-presenças-aba-presenças)
8. [Relatórios Consolidados, Alertas de Risco e Exportação](#8-relatórios-consolidados-alertas-de-risco-e-exportação)
9. [Jornada do Docente / Visitante](#9-jornada-do-docente--visitante)
10. [Validação de Justificativas e Auditoria de Acessos](#10-validação-de-justificativas-e-auditoria-de-acessos)

---

## 1. Acesso ao Sistema e Navegação Geral

### 1.1. Acesso pelo Portal Gateway
Acesse o **Portal Gateway Unificado** para visualizar o status em tempo real dos três sistemas (**SPD**, **ED** e **ETS**) e clique em **Acessar SPD**.

![Portal Gateway Unificado](docs/manual-prints/F01_01_portal_gateway.png)

### 1.2. Tela de Login (Erro de Validação e Acesso como Administrador)
Caso o e-mail, SIAPE ou senha estejam incorretos, o sistema exibe um alerta claro sem sair da tela de login:

![Erro de credenciais no login](docs/manual-prints/F01_02_login_erro.png)

Informe o **E-mail ou SIAPE** e a **Senha** do Administrador e clique em **Entrar**:

![Formulário de login preenchido](docs/manual-prints/F01_03_login_preenchido.png)

Ao entrar como Administrador, o painel exibe os 3 indicadores em tempo real no topo (**Docentes Cadastrados**, **Reuniões Concluídas** e **Docentes em Risco**) e as **6 abas de gestão**:

![Painel principal do Administrador](docs/manual-prints/F01_04_dashboard_admin_visao_geral.png)

### 1.3. Recursos do Cabeçalho (Manual do Usuário e Modo Escuro)
Clique em **Manual do Usuário** no topo para consultar as instruções diretamente dentro do sistema:

![Modal Manual do Usuário](docs/manual-prints/F01_05_modal_manual_usuario.png)

Clique em **Modo Escuro** (ou **Modo Claro**) para alternar o tema visual do SPD a qualquer momento:

![Interface em Modo Escuro](docs/manual-prints/F01_06_modo_escuro.png)

---

## 2. Gestão de Colegiados

Na aba **Colegiados & Docentes**, o card superior concentra o gerenciamento de colegiados e o card inferior o cadastro de docentes:

![Visão geral da aba Colegiados & Docentes](docs/manual-prints/F02_01_aba_colegiados_docentes.png)

### 2.1. Criar Colegiado
Digite o nome no campo **Nome do novo colegiado** e clique em **+ Adicionar Colegiado**. O colegiado aparece imediatamente na tabela com os contadores de docentes e reuniões:

![Colegiado criado na tabela](docs/manual-prints/F02_02_colegiado_criado.png)

### 2.2. Editar (Renomear) e Excluir Colegiado
Use **Editar** para renomear o colegiado ou **Excluir** para removê-lo (os docentes vinculados são preservados e apenas ficam sem colegiado):

![Colegiado renomeado na tabela](docs/manual-prints/F02_03_colegiado_editado.png)

---

## 3. Cadastrar e Gerenciar Docentes (Todas as Variações)

Na aba **Colegiados & Docentes**, clique em **+ Novo Docente** para abrir o formulário de cadastro:

![Formulário Cadastrar Novo Docente vazio](docs/manual-prints/F03_01_form_novo_docente_vazio.png)

### Variação 3A — Cadastrar Docente SEM Colegiado
Preencha **Nome Completo\***, **SIAPE**, mantenha **Colegiado Vinculado** em `(Sem colegiado vinculado)`, informe o e-mail (opcional) e deixe a senha em branco para geração automática:

![Cadastro de docente sem colegiado](docs/manual-prints/F03_02_docente_sem_colegiado_form.png)

Ao clicar em **Salvar Docente**, o sistema cria o acesso automaticamente e exibe a faixa verde com **Login**, **Senha** e o botão **Copiar senha**:

![Alerta com credenciais geradas e botão Copiar senha](docs/manual-prints/F03_03_alerta_credenciais_copiar.png)

### Variação 3B — Cadastrar Docente COM Colegiado Já Cadastrado
Clique em **+ Novo Docente**, preencha os dados, selecione o colegiado existente no campo **Colegiado Vinculado** e clique em **Gerar** para criar uma senha segura visível antes de salvar:

![Cadastro de docente com colegiado já cadastrado](docs/manual-prints/F03_04_docente_colegiado_existente_form.png)

Após salvar, o docente é listado vinculado ao colegiado e o contador no card superior é atualizado automaticamente:

![Docente salvo e vinculado ao colegiado](docs/manual-prints/F03_05_docente_colegiado_existente_salvo.png)

### Variação 3C — Cadastrar Docente COM Colegiado Ainda NÃO Cadastrado
Quando o colegiado ainda não existe na lista:
1. Primeiro, adicione o novo colegiado no card superior **Colegiados** clicando em **+ Adicionar Colegiado**:

![Criando novo colegiado antes de vincular o docente](docs/manual-prints/F03_06_criar_novo_colegiado_antes_docente.png)

2. Em seguida, clique em **+ Novo Docente**, abra **Colegiado Vinculado** e selecione o colegiado recém-criado:

![Selecionando o colegiado recém-criado no cadastro do docente](docs/manual-prints/F03_07_docente_novo_colegiado_selecionado.png)

### Variação 3D — Editar Dados, Colegiado, Perfil ou Senha do Docente
Clique em **Editar** na linha do docente para atualizar qualquer dado cadastral, alterar o colegiado, mudar o cargo (`Visitante (Docente)` / `Administrador`), desativar o usuário ou redefinir a senha:

![Formulário Editar Dados do Docente](docs/manual-prints/F03_08_editar_docente_form.png)

### Variação 3E — Busca, Filtro e Ações em Massa
Pesquise rapidamente por **Nome ou SIAPE** ou filtre por colegiado:

![Busca e filtro na tabela de docentes](docs/manual-prints/F03_09_docentes_busca_filtro.png)

Marque as caixas de seleção à esquerda de dois ou mais docentes para exibir a **barra de ações em lote**, permitindo transferir todos de colegiado, remover vínculos ou excluir em massa:

![Barra de ações em massa para docentes selecionados](docs/manual-prints/F03_10_acoes_em_massa_barra.png)

### Variação 3F — Ficha Individual de Presenças do Docente
Clique no botão **Presenças** na linha de qualquer docente para consultar seu histórico completo e ajustar status/justificativas diretamente pela ficha individual:

![Modal de presenças individuais do docente](docs/manual-prints/F03_11_modal_presencas_docente.png)

---

## 4. Agenda Mensal de Reuniões

Na aba **Agenda**, visualize o calendário mensal com navegação por mês, filtro por colegiado e legenda de cores (*Agendada*, *Concluída*, *Cancelada*):

![Visão mensal da Agenda](docs/manual-prints/F04_01_agenda_visao_mensal.png)

### 4.1. Agendar Nova Reunião
Clique sobre um dia do calendário ou no botão **+ Nova Reunião**, preencha **Colegiado**, **Nº da Reunião**, **Tipo**, **Data**, **Horário (24h)**, **Local ou Link** e **Pauta / Assuntos** e clique em **Agendar Reunião**:

![Modal Agendar Nova Reunião](docs/manual-prints/F04_02_modal_agendar_reuniao.png)

A reunião agendada aparece imediatamente no dia correspondente do calendário:

![Calendário com reunião agendada](docs/manual-prints/F04_03_agenda_com_reuniao_agendada.png)

### 4.2. Detalhes, Edição e Atalho para Lançar Presenças
Clique sobre a etiqueta da reunião no calendário para abrir **Detalhes da Reunião** com as ações **Excluir Reunião**, **Editar Dados** e **Lançar Presenças**:

![Modal Detalhes da Reunião](docs/manual-prints/F04_04_modal_detalhes_reuniao.png)

Clicando em **Editar Dados**, altere data, horário, local/link, status ou pauta:

![Modal Editar Dados da Reunião](docs/manual-prints/F04_05_modal_editar_reuniao.png)

Clicando em **Lançar Presenças** em uma reunião agendada, o SPD abre diretamente a grade de chamada já preenchida com o cabeçalho e os docentes do colegiado:

![Lançamento de presenças iniciado a partir da Agenda](docs/manual-prints/F04_06_lancar_presencas_da_agenda.png)

---

## 5. Cadastrar Frequência — Lançamento Manual

A aba **Cadastrar Frequência** oferece duas entradas: **Importar Imagem Presença (OCR)** e **Nova Reunião (Manual)**:

![Opções da aba Cadastrar Frequência](docs/manual-prints/F05_01_aba_frequencia_opcoes.png)

Clique em **+ Nova Reunião** para abrir o painel **Registro Manual de Reunião e Chamada**:

![Painel de Registro Manual de Reunião e Chamada](docs/manual-prints/F05_02_chamada_manual_aberta.png)

### 5.1. Criar Colegiado Inline sem Sair da Chamada
Se o colegiado ainda não estiver cadastrado, clique no botão **`+`** ao lado do seletor **Colegiado** para criá-lo na hora:

![Criação rápida de colegiado inline na chamada](docs/manual-prints/F05_03_criar_colegiado_inline.png)

### 5.2. Ordenar a Lista por Nome ou SIAPE
Use os botões **Nome (A-Z / Z-A)** e **SIAPE** para organizar a tabela na ordem mais conveniente para conferência:

![Ordenação da tabela por Nome ou SIAPE](docs/manual-prints/F05_04_ordenacao_nome_siape.png)

### 5.3. Lançar Presenças, Faltas e Faltas Justificadas
Para cada docente, selecione `PRESENTE`, `FALTA` ou `JUSTIFICADA` (ao marcar `JUSTIFICADA`, o campo de motivo ao lado é habilitado):

![Grade de chamada com status PRESENTE, FALTA e JUSTIFICADA](docs/manual-prints/F05_05_status_presenca_falta_justificada.png)

### 5.4. Adicionar e Cadastrar Novo Docente Diretamente na Chamada
Clique em **+ Adicionar Docente na Lista** para incluir um docente extra: você pode vinculá-lo a um docente já cadastrado no seletor ou digitar o **Nome** e **SIAPE** e clicar em **+ Cadastrar** para registrá-lo no sistema na mesma tela:

![Cadastro de novo docente inline na lista de chamada](docs/manual-prints/F05_06_adicionar_novo_docente_na_chamada.png)

Ao concluir a revisão, clique em **Confirmar e Salvar Presenças** — os indicadores do topo são atualizados imediatamente:

![Indicadores atualizados após salvar a reunião](docs/manual-prints/F05_07_chamada_salva_sucesso.png)

---

## 6. Cadastrar Frequência — Leitura Automática via OCR

No card **Importar Imagem Presença**, selecione ou arraste a foto/digitalização da folha de presença. O sistema abre a tela dividida (**Split View**) com o **Documento Original** à esquerda e os dados extraídos automaticamente à direita:

![Conferência da Folha Lida em visão dividida (Split View)](docs/manual-prints/F06_01_ocr_split_view.png)

### 6.1. Zoom no Documento Original
Use os controles **`-`**, **`+`** e **`Reset`** no painel esquerdo para ampliar assinaturas e marcações de falta na folha escaneada:

![Zoom ampliado no documento original do OCR](docs/manual-prints/F06_02_ocr_zoom_documento.png)

### 6.2. Docentes Não Encontrados no Banco (Linhas em Destaque Amarelo)
Quando um nome lido na folha não consta no banco (ou tem grafia diferente), a linha aparece destacada em amarelo com duas opções:
- Selecionar o professor correspondente em **Ou vincular a docente já cadastrado...**; ou
- Conferir nome/SIAPE e clicar em **+ Cadastrar** para criar o docente na hora.

![Linhas amarelas de docentes não encontrados no OCR](docs/manual-prints/F06_03_ocr_docente_nao_encontrado.png)

---

## 7. Histórico de Presenças (Aba Presenças)

A aba **Presenças** lista todas as reuniões em ordem cronológica com placar de presentes, acesso à **Imagem** original (quando importada via OCR), **Ata**, **Editar** e **Excluir**:

![Tabela de Histórico de Reuniões](docs/manual-prints/F07_01_historico_reunioes.png)

Clicando em **Editar**, abre-se o modal **Lista de Presenças da Reunião**, com contadores por status, ações rápidas em lote (*Marcar Todos Presentes* / *Marcar Todos Falta*) e edição individual:

![Modal de edição da lista de presenças da reunião](docs/manual-prints/F07_02_modal_editar_presencas_reuniao.png)

---

## 8. Relatórios Consolidados, Alertas de Risco e Exportação

Na aba **Relatórios**, acompanhe convocações, presenças, faltas, faltas consecutivas, taxa de assiduidade e a classificação automática da situação (**REGULAR**, **ATENÇÃO** e **ALERTA PUNIÇÃO**), além dos botões **Baixar CSV (Excel)** e **Baixar PDF / Imprimir**:

![Relatório Consolidado e Alertas com todos os badges](docs/manual-prints/F08_01_relatorio_consolidado_geral.png)

Use o filtro de **Colegiado** e o intervalo **Data Início** / **Data Fim** (`DD/MM/AAAA`) e clique em **Filtrar Período** para gerar recortes específicos (como um semestre letivo):

![Relatório filtrado por colegiado e período](docs/manual-prints/F08_02_relatorio_filtrado_periodo.png)

---

## 9. Jornada do Docente / Visitante

Quando o docente faz login com seu **SIAPE** ou **E-mail**, acessa seu painel individual com **2 abas** (**Minhas Faltas** e **Próximas Reuniões**), resumo de assiduidade, exportação individual (**Baixar CSV** / **Baixar PDF / Imprimir**) e — ao atingir 2 faltas consecutivas — o **aviso preventivo regimental** em destaque:

![Painel Minhas Faltas do Docente com alerta preventivo](docs/manual-prints/F09_01_docente_minhas_faltas_visao_geral.png)

### 9.1. Enviar Justificativa de Falta
Clique em **Justificar Falta** na reunião com ausência não justificada, informe o motivo no modal e clique em **Enviar para Validação**:

![Modal Justificar Falta preenchido pelo docente](docs/manual-prints/F09_02_docente_modal_justificar_falta.png)

O registro passa imediatamente para `AGUARDANDO VALIDAÇÃO` e permite ajustes pelo botão **Alterar Justificativa** enquanto o Administrador ainda não decidiu:

![Status AGUARDANDO VALIDAÇÃO no histórico do docente](docs/manual-prints/F09_03_docente_aguardando_validacao.png)

### 9.2. Consultar Próximas Reuniões
Na aba **Próximas Reuniões**, o docente acompanha todas as sessões futuras agendadas, com data, horário, tipo, local/link e pauta:

![Aba Próximas Reuniões do Docente](docs/manual-prints/F09_04_docente_proximas_reunioes.png)

---

## 10. Validação de Justificativas e Auditoria de Acessos

### 10.1. Quadro de Avisos de Justificativa (Administrador)
Assim que um docente envia justificativas, o painel **Avisos de Justificativa para Validação** aparece em destaque no topo da tela do Administrador com os botões **Aprovar** e **Rejeitar**:

![Quadro de Avisos de Justificativa para Validação no painel do Administrador](docs/manual-prints/F10_01_admin_aviso_justificativa_pendente.png)

### 10.2. Auditoria de Acessos e Justificativas
Na aba **Acessos & Justificativas**, o Administrador acompanha a linha do tempo completa de logins de docentes (`ACESSO`) e solicitações de justificativa (`JUSTIFICATIVA`) com suas respectivas decisões (`APROVADA`, `REJEITADA`, `PENDENTE`):

![Painel de Auditoria — Acessos e Justificativas](docs/manual-prints/F10_02_auditoria_visao_geral.png)

Os filtros no topo permitem isolar apenas **Acessos ao Sistema (Login)** ou **Justificativas de Falta** e pesquisar por docente, SIAPE ou trecho do motivo:

![Auditoria filtrada por Justificativas de Falta](docs/manual-prints/F10_03_auditoria_filtrada.png)

### 10.3. Reflexo Imediato no Painel do Docente
Após a decisão do Administrador, o painel do docente reflete instantaneamente tanto a aprovação (`FALTA JUSTIFICADA`, que deixa de contar como falta injustificada e encerra a sequência atual de faltas consecutivas) quanto eventual rejeição (`REJEITADA`):

![Reflexo da aprovação e rejeição de justificativas no painel do docente](docs/manual-prints/F10_04_docente_reflexo_validacao.png)
