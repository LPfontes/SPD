# Manual do Usuário — SPD (Sistema de Presença Docente)

**Gestão de Assiduidade de Colegiado • UFPB**

---

## Sumário

1. [Apresentação do Sistema](#1-apresentação-do-sistema)
2. [Acesso e Login (Direto e via Portal Gateway SSO)](#2-acesso-e-login-direto-e-via-portal-gateway-sso)
3. [Perfis de Usuário](#3-perfis-de-usuário)
4. [Navegação Geral e Recursos do Cabeçalho](#4-navegação-geral-e-recursos-do-cabeçalho)
5. [Guia do Administrador (`ADMIN`)](#5-guia-do-administrador-admin)
   - [5.1. Painel de Indicadores e Avisos de Justificativas](#51-painel-de-indicadores-e-avisos-de-justificativas)
   - [5.2. Aba 1: Cadastrar Frequência (Leitura via OCR ou Manual)](#52-aba-1-cadastrar-frequência-leitura-via-ocr-ou-manual)
   - [5.3. Aba 2: Presenças (Histórico de Reuniões)](#53-aba-2-presenças-histórico-de-reuniões)
   - [5.4. Aba 3: Agenda Mensal de Reuniões](#54-aba-3-agenda-mensal-de-reuniões)
   - [5.5. Aba 4: Relatórios Consolidados e Alertas de Risco](#55-aba-4-relatórios-consolidados-e-alertas-de-risco)
   - [5.6. Aba 5: Colegiados & Docentes (Cadastros e Ações em Massa)](#56-aba-5-colegiados--docentes-cadastros-e-ações-em-massa)
   - [5.7. Aba 6: Acessos & Justificativas (Auditoria)](#57-aba-6-acessos--justificativas-auditoria)
6. [Guia do Docente / Visitante (`VISITANTE`)](#6-guia-do-docente--visitante-visitante)
   - [6.1. Aba 1: Minhas Faltas e Solicitação de Justificativa](#61-aba-1-minhas-faltas-e-solicitação-de-justificativa)
   - [6.2. Aba 2: Próximas Reuniões](#62-aba-2-próximas-reuniões)
7. [Regras Institucionais de Assiduidade e Alertas](#7-regras-institucionais-de-assiduidade-e-alertas)
8. [Perguntas Frequentes (FAQ) e Solução de Problemas](#8-perguntas-frequentes-faq-e-solução-de-problemas)

---

## 1. Apresentação do Sistema

O **Sistema de Presença Docente (SPD)** é destinada ao controle de reuniões de colegiado, registro de frequência docente (manual ou automatizado por **reconhecimento óptico de caracteres — OCR** de atas e listas de presença escaneadas), acompanhamento de justificativas de ausência e geração de alertas preventivos de faltas consecutivas.

```mermaid
flowchart LR
    GW["Portal Gateway Unificado (SSO)"] -->|Login Único| SPD["SPD - Sistema de Presença Docente"]
    SPD --> ADM["Perfil Administrador"]
    SPD --> DOC["Perfil Docente / Visitante"]
    ADM --> A1["Cadastrar Frequência (OCR / Manual)"]
    ADM --> A2["Histórico de Presenças"]
    ADM --> A3["Agenda Mensal"]
    ADM --> A4["Relatórios e Alertas de Risco"]
    ADM --> A5["Colegiados & Docentes"]
    ADM --> A6["Auditoria de Acessos & Justificativas"]
    DOC --> D1["Minhas Faltas e Justificativas"]
    DOC --> D2["Próximas Reuniões do Colegiado"]
```

---

## 2. Acesso e Login (Direto e via Portal Gateway SSO)

O SPD pode ser acessado de duas maneiras:

### Opção A: Via Portal Gateway Unificado (Single Sign-On — Recomendado)
1. Acesse o **Portal Gateway**:
   - **Produção:** `https://gateway.vttserver.com.br`
   - **Ambiente Local:** `http://localhost:4000`
2. Informe seu **E-mail institucional**, **matrícula SIAPE** ou **usuário** e sua **senha**.
3. Clique em **Entrar no SPD com SSO** (ou selecione o SPD como destino inicial no login). Você será autenticado automaticamente no SPD sem precisar digitar a senha novamente.

### Opção B: Acesso Direto ao SPD
1. Acesse diretamente o endereço do SPD:
   - **Produção:** `https://spd.vttserver.com.br`
   - **Ambiente Local:** `http://localhost:3000`
2. Na tela de login:
   - **E-mail ou SIAPE:** Digite seu e-mail cadastrado (ex.: `admin@spd.local` ou `docente@ufpb.br`) ou sua matrícula **SIAPE** (ex.: `1234567`).
   - **Senha:** Digite sua senha de acesso.
3. Clique em **Entrar no Sistema**.

---

## 3. Perfis de Usuário

O SPD adapta automaticamente sua interface de acordo com o perfil do usuário autenticado:

| Perfil | Quem utiliza | Funcionalidades liberadas |
| :--- | :--- | :--- |
| **Administrador (`ADMIN`)** | Chefia de departamento, coordenação de colegiado e secretaria acadêmica | Acesso completo: gestão de colegiados e docentes, agendamento de reuniões, leitura de listas por OCR, chamada manual, validação de justificativas de faltas, relatórios analíticos e auditoria de acessos. |
| **Docente (`VISITANTE`)** | Professores membros de colegiado | Consulta individual do próprio índice de assiduidade, histórico de presenças/faltas, envio de justificativas de falta para análise da coordenação e consulta da agenda de próximas reuniões do seu colegiado. |

---

## 4. Navegação Geral e Recursos do Cabeçalho

No topo de todas as telas do SPD, a barra superior oferece:
- **Botão `Portal Gateway`:** Retorna com um clique ao Portal Gateway Unificado para alternar para os demais sistemas integrados (**ED** e **Sistema-ETS**).
- **Identificação do Usuário:** Exibe o seu nome completo e o seu perfil ativo (**Administrador** ou **Docente**).
- **Botão `Sair`:** Encerra sua sessão atual com segurança.
- **Botão `Modo Escuro` / `Modo Claro`:** Alterna instantaneamente o tema visual do sistema entre alto contraste escuro e claro (a preferência fica salva no navegador).

---

## 5. Guia do Administrador (`ADMIN`)

Ao entrar como **Administrador**, você visualizará o painel executivo no topo e a barra com **6 abas de gestão**.

### 5.1. Painel de Indicadores e Avisos de Justificativas

Logo abaixo do cabeçalho são exibidos três indicadores em tempo real:
1. **Total de Docentes:** Quantidade total de professores cadastrados.
2. **Reuniões Concluídas:** Total de sessões de colegiado já realizadas com frequência lançada.
3. **Docentes em Situação de Risco:** Quantidade de docentes que atingiram **2 ou mais faltas consecutivas** ou **3 faltas no histórico**.

#### Quadro de Avisos — Justificativas de Falta Pendentes
Sempre que um docente enviar uma justificativa de ausência pelo seu painel, um card de destaque aparecerá acima das abas listando:
- Número e data da reunião;
- Nome do docente, SIAPE e colegiado;
- Texto do motivo enviado pelo docente;
- Botões de decisão imediata:
  - **`Validar (Justificar)`**: Aprova a justificativa, altera o status da presença para **`JUSTIFICADA`** e recalcula automaticamente as faltas e a assiduidade do docente.
  - **`Rejeitar`**: Mantém o registro como **`FALTA`** não justificada e registra a rejeição no histórico do docente.

---

### 5.2. Aba 1: Cadastrar Frequência (Leitura via OCR ou Manual)

Esta aba permite registrar uma reunião realizada e lançar a presença dos docentes de duas formas:

#### Modo 1: Importar Imagem Presença (Leitura Automática via OCR)
Ideal para atas ou listas de presença físicas assinadas e escaneadas:
1. No card **Importar Imagem Presença**, arraste e solte o arquivo da folha escaneada (`.png`, `.jpg` ou `.pdf`) ou clique em **`Selecionar e Processar Imagem`**.
2. O motor de OCR analisará o cabeçalho da folha e as linhas de assinatura dos docentes.
3. O sistema abrirá o painel **Conferência da Folha Lida** em visão dividida (*Split View*):
   - **À esquerda (Documento Original):** Visualizador da imagem escaneada com botões de zoom (`-`, `+`, `Reset`) para conferência visual.
   - **À direita (Metadados e Lista de Chamada):**
     - Confira ou ajuste o **Nº da Reunião**, **Data (`DD/MM/AAAA`)**, **Horário**, **Tipo** (*Ordinária* ou *Extraordinária*) e **Colegiado** (você também pode criar um colegiado na hora clicando no botão **`+`** ao lado do seletor).
     - **Docentes reconhecidos:** Já aparecem vinculados ao cadastro do banco com o status sugerido (`PRESENTE`, `FALTA` ou `JUSTIFICADA`).
     - **Docentes não encontrados no banco (linhas destacadas):** Você pode selecioná-los no menu *"Vincular a docente existente..."* caso o nome tenha sido lido com pequena variação, ou clicar em **`+ Cadastrar`** na coluna de ação para cadastrar o docente imediatamente (o sistema já cria o acesso dele e exibe a senha provisória).
4. Caso queira incluir alguém manualmente na lista, clique em **`+ Adicionar Docente na Lista`**.
5. Revise os status e clique em **`Confirmar e Salvar Presenças`**.

#### Modo 2: Nova Reunião (Lançamento Manual)
Ideal para reuniões realizadas sem folha física escaneada (ex.: reuniões remotas):
1. No card **Nova Reunião**, clique em **`+ Nova Reunião`**.
2. Selecione o **Colegiado**: o sistema carregará automaticamente todos os docentes daquele colegiado na tabela com o status inicial `PRESENTE`.
3. Preencha o **Nº da Reunião**, **Data (`DD/MM/AAAA`)**, **Horário** e **Tipo**.
4. Para cada docente, ajuste o seletor de **Presença** entre:
   - `PRESENTE`
   - `FALTA`
   - `JUSTIFICADA` (habilita o campo de texto **Justificativa** ao lado para anotar o motivo, como atestado, licença ou congresso).
5. Clique em **`Confirmar e Salvar Presenças`**.

---

### 5.3. Aba 2: Presenças (Histórico de Reuniões)

Lista todas as reuniões cadastradas em ordem cronológica com:
- **Reunião (`#Nº`)**, **Tipo** (*ORDINARIA* / *EXTRAORDINARIA*), **Data e Horário**, **Status** (*CONCLUIDA* / *AGENDADA*) e placar de **Presentes / Total de Convocados**.
- **Coluna Ações:**
  - **`Editar`**: Abre a janela modal com a lista de presença da reunião, permitindo alterar o status (`PRESENTE`, `FALTA`, `JUSTIFICADA`) ou a justificativa de qualquer docente. Ao salvar, todos os índices de assiduidade são recalculados automaticamente.
  - **`Imagem`**: (Exibido quando a reunião foi importada via OCR) Abre a imagem original da folha de frequência escaneada em uma nova guia.
  - **`Ata` / `Ata (.pdf)`**: Exibe a pauta/deliberações ou abre o documento PDF da ata.
  - **`Excluir`**: Remove a reunião após confirmação e recalcula os índices dos docentes.

---

### 5.4. Aba 3: Agenda Mensal de Reuniões

Apresenta um calendário mensal interativo para planejamento das sessões dos colegiados:

1. **Navegação e Filtros:**
   - Use os botões **`<`**, **`Hoje`** e **`>`** para navegar pelos meses.
   - Utilize o seletor **Todos os Colegiados** para filtrar o calendário por um colegiado específico.
2. **Agendar Nova Reunião:**
   - Clique diretamente sobre **qualquer dia do calendário** ou no botão **`+ Nova Reunião`**.
   - Preencha **Colegiado***, **Nº da Reunião***, **Tipo***, **Data (`DD/MM/AAAA`)***, **Horário**, **Local ou Link** (ex.: *Sala 104* ou link do *Google Meet*) e **Pauta / Assuntos**.
   - Clique em **`Agendar Reunião`**.
3. **Consultar, Editar ou Lançar Presenças de uma Reunião do Calendário:**
   - As reuniões aparecem no dia correspondente identificadas por cores na legenda:
     - **Agendada** | **Concluída** | **Cancelada**
   - Clique sobre a etiqueta da reunião no calendário para abrir os **Detalhes da Reunião**:
     - **`Editar Dados`**: Altera data, horário, local/link, pauta ou status da reunião.
     - **`Lançar Presenças`**: Se a reunião estava *Agendada*, leva você diretamente para a tela de chamada com todos os dados e docentes da reunião já preenchidos. Se já estava *Concluída*, abre o modal de edição de presenças.
     - **`Excluir Reunião`**: Cancela e remove o registro da reunião.

---

### 5.5. Aba 4: Relatórios Consolidados e Alertas de Risco

Exibe o quadro analítico de assiduidade de todo o corpo docente:
- **Filtro por Período:** Informe a **Data Início (`DD/MM/AAAA`)** e a **Data Fim (`DD/MM/AAAA`)** e clique em **`Filtrar Período`** para recalcular as métricas considerando apenas as reuniões daquele intervalo (ex.: semestre letivo).
- **Colunas Analíticas:**
  - *Docente*, *SIAPE*, *Colegiado*;
  - *Convocações*, *Presenças*, *Faltas*, *Consecutivas* e *Assiduidade (%)*;
  - **Situação (Badges de Alerta):**
    - **`Regular`**: Docente sem faltas críticas.
    - **`Atenção`**: Docente possui falta registrada, mas abaixo do limiar de risco.
    - **`Alerta Punição`**: Docente atingiu **2 ou mais faltas consecutivas** ou **3 faltas no histórico**.

---

### 5.6. Aba 5: Colegiados & Docentes (Cadastros e Ações em Massa)

Dividida em duas seções de gerenciamento:

#### 1. Gestão de Colegiados
- **Criar Colegiado:** Digite o nome no campo superior (ex.: *Colegiado de Ciência da Computação*) e clique em **`+ Adicionar Colegiado`**.
- **Editar / Excluir:** Na tabela de colegiados, visualize quantos docentes e reuniões estão vinculados a cada um e use os botões **`Editar`** (renomear) ou **`Excluir`**.

#### 2. Gestão de Docentes e Credenciais de Acesso
- **Cadastrar Novo Docente:**
  1. Clique em **`+ Novo Docente`**.
  2. Preencha **Nome Completo***, **SIAPE**, **Colegiado Vinculado** e **E-mail de Acesso**.
  3. **Senha de Acesso:** Digite uma senha manualmente, clique no botão **`Gerar`** para criar uma senha segura de 10 caracteres, ou deixe em branco para que o sistema gere automaticamente.
  4. Escolha o **Cargo / Perfil** (`Visitante (Docente)` ou `Administrador`) e o **Status** (`Ativo` / `Inativo`).
  5. Clique em **`Salvar Docente`**.
  6. **Aviso de Credenciais:** Ao salvar, o sistema exibe uma faixa destacada com o **Login** (SIAPE ou e-mail) e a **Senha** gerada, acompanhada do botão **`Copiar senha`** para facilitar o envio ao docente.
- **Busca e Filtros:** Pesquise instantaneamente por nome ou SIAPE e filtre por colegiado.
- **Ações Individuais na Tabela de Docentes:**
  - **`Presenças`**: Abre o histórico completo de reuniões daquele docente específico, permitindo consultar seu resumo e alterar o status/justificativa de qualquer reunião diretamente na ficha dele.
  - **`Editar`**: Altera dados cadastrais, colegiado, perfil, status ou redefine a senha do docente.
  - **`Excluir`**: Remove o docente do sistema.
- **Ações em Massa (Múltipla Seleção):**
  - Marque as caixas de seleção à esquerda dos docentes (ou marque o topo da coluna para selecionar todos os listados).
  - Uma barra de ações em massa surgirá permitindo **vincular ou transferir vários docentes para um colegiado de uma só vez** ou **excluir selecionados em massa**.

---

### 5.7. Aba 6: Acessos & Justificativas (Auditoria)

Painel de transparência e rastreabilidade das ações dos docentes no sistema:
- **Indicadores no Topo:** Total de *Acessos Registrados (Login)*, *Justificativas Enviadas* e *Justificativas Pendentes*.
- **Filtros:** Filtre por **Tipo de Registro** (*Todos*, *Acessos ao Sistema (Login)* ou *Justificativas de Falta*) e busque por nome, SIAPE, e-mail ou palavras-chave da justificativa.
- **Tabela de Eventos:** Registra a data e hora exatas de cada login de docente e de cada justificativa submetida, com a respectiva situação (`REGISTRADO`, `PENDENTE`, `APROVADA` ou `REJEITADA`).

---

## 6. Guia do Docente / Visitante (`VISITANTE`)

Quando um professor acessa o SPD com seu **SIAPE** ou **E-mail** (ou via **Portal Gateway**), o sistema apresenta uma interface dedicada e simplificada com **2 abas**:

### 6.1. Aba 1: Minhas Faltas e Solicitação de Justificativa

1. **Resumo Individual no Topo:**
   - **Minhas Presenças:** Total de reuniões em que sua presença foi registrada.
   - **Minhas Faltas:** Total de ausências não justificadas.
   - **Faltas Consecutivas:** Contador atual de ausências seguidas.
   - **Taxa de Assiduidade:** Seu percentual geral de presença nas reuniões convocadas.
2. **Alerta Preventivo Individual:**
   - Caso você atinja **2 faltas consecutivas**, um aviso amarelo de atenção será exibido no topo informando sobre o risco regimental antes da próxima sessão.
3. **Como Justificar uma Falta:**
   - Na tabela **Histórico Individual por Reunião**, localize a reunião com situação **`FALTA NÃO JUSTIFICADA`**.
   - Na coluna *Ações*, clique no botão **`Justificar Falta`** (ou **`Alterar Justificativa`** caso ela ainda esteja pendente de análise).
   - Na janela que se abrirá, descreva o motivo da ausência (ex.: *Atestado médico*, *Participação em banca examinadora*, *Congresso acadêmico*) e clique em **`Enviar para Validação`**.
   - O status na coluna *Justificativa Registrada* mudará para **`AGUARDANDO VALIDAÇÃO`** até que a coordenação/secretaria aprove ou rejeite a solicitação. Quando aprovada, sua situação na reunião passa automaticamente para **`FALTA JUSTIFICADA`** e deixa de contar como falta.

---

### 6.2. Aba 2: Próximas Reuniões

Permite consultar todas as reuniões futuras agendadas para o colegiado, exibindo:
- **Nº da Reunião** e **Colegiado**;
- **Data**, **Horário** e **Tipo** (*Ordinária* ou *Extraordinária*);
- **Local / Link** (sala presencial ou link da videochamada);
- **Pauta** prevista para a sessão.

---

## 7. Regras Institucionais de Assiduidade e Alertas

O SPD calcula os indicadores automaticamente a cada lançamento ou alteração de chamada, seguindo as regras regimentais:

1. **Fórmula da Taxa de Assiduidade:**
   $$\text{Taxa de Assiduidade (\%)} = \left(\frac{\text{Total de Presenças}}{\text{Total de Reuniões Convocadas}}\right) \times 100$$
2. **Faltas Justificadas (`JUSTIFICADA`):**
   - Quando uma falta é lançada como `JUSTIFICADA` pelo administrador — ou quando a justificativa enviada pelo docente é **aprovada** — ela **não contabiliza como falta não justificada** e encerra a sequência atual de faltas consecutivas (todo o histórico de sequências encerradas continua disponível na sub-aba **Ocorrências de Faltas Consecutivas** em *Relatórios*).
3. **Alerta Preventivo de Risco (2 Faltas Consecutivas):**
   - Ao atingir **2 faltas consecutivas**, o docente entra em estado de **Situação de Risco**, recebendo destaque no painel do Administrador e aviso preventivo no seu próprio painel.
4. **Registro Histórico de Infração (3 Faltas):**
   - Ao atingir **3 faltas**, o sistema marca o indicador histórico de infração (`Alerta Punição`) no relatório consolidado para providências do colegiado.

---

## 8. Perguntas Frequentes (FAQ) e Solução de Problemas

**1. Esqueci minha senha de docente ou não consigo entrar. Como proceder?**
Solicite ao Administrador do colegiado que acesse a aba **Colegiados & Docentes**, clique em **`Editar`** no seu cadastro e gere uma nova senha no campo **Senha de Acesso** (ou verifique se o seu usuário está com status **Ativo**).

**2. O docente pode fazer login usando apenas a matrícula SIAPE?**
Sim. Tanto na tela de login direto do SPD quanto no **Portal Gateway Unificado**, o docente pode digitar sua matrícula **SIAPE** (7 dígitos) ou seu **e-mail institucional** no campo de identificação.

**3. Ao importar uma ata via OCR, um professor apareceu destacado em amarelo como "não encontrado". O que fazer?**
Isso ocorre quando o nome na folha física ainda não está cadastrado no banco ou possui abreviações diferentes. Na própria linha da tabela de conferência do OCR, você pode:
- Selecionar o docente correspondente na lista *"Vincular a docente existente..."*; ou
- Clicar no botão **`+ Cadastrar`** ao final da linha para criá-lo instantaneamente sem sair da tela de chamada.

**4. Lancei uma falta por engano em uma reunião já salva. Como corrigir?**
Acesse a aba **Presenças** (ou a ficha do professor em **Colegiados & Docentes** → botão **`Presenças`**), clique em **`Editar`**, altere o status do docente para `PRESENTE` ou `JUSTIFICADA` e clique em **`Salvar Alterações`**. Todos os contadores e taxas serão atualizados imediatamente.
