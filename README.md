# 🎓 SPD - Sistema de Gestão de Assiduidade de Colegiado

O **SPD** é uma solução para controle de registro de docentes, reuniões de colegiado acadêmico e presenças, gerando alertas preventivos de risco e relatórios de assiduidade.

---

## Sumário
- [1. Visão Geral e Arquitetura](#1-visão-geral-e-arquitetura)
- [2. Stack Tecnológica](#2-stack-tecnológica)
- [3. Modelo de Dados Relacional](#3-modelo-de-dados-relacional)
- [4. Autenticação e Perfis de Usuário (RBAC)](#4-autenticação-e-perfis-de-usuário-rbac)
- [5. Status do Projeto & Roadmap](#5-status-do-projeto--roadmap)
- [6. Como Executar Localmente](#6-como-executar-localmente)
- [7. Execução dos Testes Automatizados (TDD)](#7-execução-dos-testes-automatizados-tdd)
- [8. Documentação da API REST](#8-documentação-da-api-rest)
- [9. Histórico de Incrementos (Changelog)](#9-histórico-de-incrementos-changelog)

---

## 1. Visão Geral e Arquitetura

O sistema adota uma **arquitetura desacoplada dividida em Frontend e Backend**:

```
SPD/
├── backend/                  # Servidor de API REST, Autenticação JWT, Regras de Negócio e OCR Local
│   ├── src/
│   │   ├── controllers/      # Controladores REST (auth, usuários, docentes, colegiados, reuniões, índices, relatórios, ocr)
│   │   ├── middlewares/      # Middlewares JWT e controle de acesso por perfil (authMiddleware.js)
│   │   ├── routes/           # Definição de endpoints Express com proteção RBAC
│   │   ├── services/         # Motor de OCR e recálculo transacional de assiduidade
│   │   ├── db/               # Conexão PostgreSQL (pg.Pool), DDL (init.sql) e seed do admin padrão
│   │   ├── app.js            # Instância Express configurada (CORS, JSON, static)
│   │   └── server.js         # Entrypoint do servidor Node.js
│   ├── test/                 # Suíte de testes TDD (Vitest + Supertest)
│   ├── vitest.config.js      # Configuração Vitest para testes de integração
│   └── package.json          # Dependências do backend
│
├── frontend/                 # Interface Web Minimalista em React + Vite
│   ├── index.html            # Ponto de entrada HTML da SPA React
│   ├── vite.config.js        # Configuração do Vite (build para dist/ e proxy /api)
│   ├── css/                  # Módulos CSS temáticos (base, layout, frequencia, agenda, relatorios, cadastros, tabelas, style.css)
│   ├── src/                  # Código-fonte React (App.jsx, main.jsx, components/, context/, pages/, services/)
│   ├── dist/                 # Bundle de produção gerado por npm run build:frontend (servido pelo backend)
│   └── package.json          # Dependências (react, react-dom, vite) e scripts do frontend
│
├── docker-compose.yml        # Infraestrutura de banco PostgreSQL 16
└── package.json              # Orquestrador monorepo da raiz com scripts integrados
```

### Regras de Negócio Institucionais
- **Alerta de Situação de Risco (US4):** Detecta docentes que atingiram **2 faltas consecutivas**, emitindo alerta prévio antes da 3ª falta.
- **Histórico de Infrações (US5):** Registra a ocorrência histórica quando um docente atinge **3 faltas**, mantendo o registro de infração permanentemente.
- **Taxa de Assiduidade (US6):** Calcula a taxa percentual por docente:
  $$\text{Taxa de Assiduidade} = \left(\frac{\text{total\_presencas}}{\text{total\_reunioes\_convocadas}}\right) \times 100$$
- **Tabela Auxiliar Consolidada (`indice_faltas_docente`):** Materialização de métricas atualizada de forma atômica (`BEGIN ... COMMIT`) a cada alteração de presenças, garantindo dashboards em tempo real sem sobrecarga de processamento.
- **OCR com Prevenção de Falsos Positivos:** Identificação heurística de assinaturas em imagens de chamada com segregação interativa entre membros reconhecidos e não encontrados.

---

## 2. Stack Tecnológica

- **Backend:** Node.js (v24+ / ESM), Express.js, JWT (`jsonwebtoken`), `bcryptjs` (hash de senhas), Tesseract.js (OCR local), Sharp (processamento e convolução de imagem), Multer, pg (node-postgres).
- **Banco de Dados:** PostgreSQL 16 (Docker Compose).
- **Testes & TDD:** Vitest + Supertest.
- **Frontend:** React 19 + Vite 8, CSS3 modular minimalista (Cores `#284977`, `#D0E0F7`, `#ff9900`, sem glassmorphism, zero ícones, Dark Mode e White Mode).


---

## 3. Modelo de Dados Relacional

```mermaid
erDiagram
    COLEGIADO ||--o{ DOCENTE : "possui"
    COLEGIADO ||--o{ REUNIAO : "realiza"
    DOCENTE ||--o{ PRESENCA : "registra"
    REUNIAO ||--o{ PRESENCA : "contem"
    DOCENTE ||--|| INDICE_FALTAS_DOCENTE : "mantém métricas consolidadas"
    DOCENTE ||--o{ USUARIO : "vincula perfil VISITANTE"

    COLEGIADO {
        int id PK
        string nome UK
        timestamp created_at
    }

    DOCENTE {
        int id PK
        string nome
        string siape UK
        int colegiado_id FK
        timestamp created_at
        timestamp updated_at
    }

    REUNIAO {
        int id PK
        date data
        time horario
        int numero
        enum tipo "ORDINARIA, EXTRAORDINARIA"
        enum status "AGENDADA, CONCLUIDA, CANCELADA"
        text pauta
        string local_link
        string folha_frequencia_url
        string imagem_ata_url
        string ata_url
        text ata_conteudo
        int colegiado_id FK
    }

    PRESENCA {
        int id PK
        int docente_id FK
        int reuniao_id FK
        enum status "PRESENTE, FALTA, JUSTIFICADA"
        text justificativa
    }

    INDICE_FALTAS_DOCENTE {
        int docente_id PK, FK
        int total_reunioes_convocadas
        int total_presencas
        int total_faltas
        int total_justificadas
        int faltas_consecutivas_atuais
        boolean atingiu_tres_faltas_historico
        numeric taxa_assiduidade_geral
        timestamp ultima_atualizacao
    }

    USUARIO {
        int id PK
        string nome
        string email UK
        string senha_hash
        enum role "ADMIN, VISITANTE"
        int docente_id FK "Obrigatório para VISITANTE"
        boolean ativo
        timestamp created_at
        timestamp updated_at
    }
```

---

## 4. Autenticação e Perfis de Usuário (RBAC)

O sistema implementa autenticação baseada em **JWT (JSON Web Token)** com controle de acesso por papéis (**RBAC**), diferenciando a experiência e as permissões entre administradores e docentes.

### Perfis Disponíveis (`usuario_role`)

| Perfil | Vínculo com Docente | Permissões no Backend (API) | Experiência no Frontend |
| :--- | :--- | :--- | :--- |
| **`ADMIN`** (Administrador) | Opcional (`null` por padrão) | Acesso irrestrito: CRUD de docentes, colegiados, reuniões, lançamento/edição de presenças, OCR, relatórios analíticos gerais, log de acessos/justificativas e gestão de usuários (`/api/usuarios`). | Exibe cards de métricas institucionais e todas as abas administrativas (`Cadastrar Frequência`, `Presenças`, `Agenda`, `Relatórios`, `Colegiados & Docentes` e `Acessos & Justificativas`). |
| **`VISITANTE`** (Docente) | **Obrigatório** (`docente_id NOT NULL`, garantido pela constraint `chk_docente_visitante`) | Consulta exclusiva dos próprios dados de assiduidade e histórico de reuniões via `GET /api/indices/me`. Bloqueado (`403 Forbidden`) em rotas administrativas. | Oculta métricas globais e abas administrativas; exibe exclusivamente o painel **Minha Frequência** com o resumo de presenças, faltas, taxa de assiduidade e alertas individuais do docente logado. |

### Fluxo de Autenticação e Sessão
- **Login (`POST /api/auth/login`):** Valida `email` e `senha` (hash `bcryptjs`) e verifica se `ativo = true`. Retorna um token JWT válido por **8 horas** (`expiresIn: '8h'`) e os dados do usuário (`id`, `nome`, `email`, `role`, `docente_id`).
- **Verificação de Sessão (`GET /api/auth/me`):** Retorna os dados atualizados do usuário autenticado e os dados do docente associado (quando aplicável).
- **Middlewares (`backend/src/middlewares/authMiddleware.js`):**
  - `autenticar`: Valida o cabeçalho `Authorization: Bearer <token>` e popula `req.usuario`.
  - `autorizar(rolesPermitidos)`: Verifica se `req.usuario.role` pertence aos papéis autorizados (retorna `403` em caso negativo).
  - `autenticarOpcional`: Extrai o usuário quando o token é enviado sem bloquear rotas públicas/híbridas.
- **Administrador Padrão:** Na inicialização do banco (`initDatabase()`), caso ainda não exista, é criado automaticamente o administrador padrão:
  - **E-mail:** `admin@spd.local`
  - **Senha padrão:** `admin123` (configurável via variável de ambiente `ADMIN_DEFAULT_PASSWORD`)
- **Frontend ([api.js](frontend/src/services/api.js) e [AuthContext.jsx](frontend/src/context/AuthContext.jsx)):**
  - A função `authFetch()` anexa automaticamente o token armazenado em `localStorage` (`spd_token`) e limpa a sessão caso receba `401 Unauthorized`.
  - `AuthContext` controla o usuário autenticado e os componentes de navegação alternam dinamicamente as abas de `ADMIN` e a visão exclusiva de `VISITANTE`.

---

## 5. Status do Projeto & Roadmap

- [x] **Etapa 1:** Modelagem de dados e scripts DDL do banco PostgreSQL (`init.sql`).
- [x] **Etapa 2.1:** Suíte de testes TDD e API REST para **CRUD de Docentes (US1)** e controle de colegiados.
- [x] **Etapa 2.2:** Suíte de testes TDD e API REST para **CRUD de Reuniões e Lançamento de Presenças (US2)** com recálculo transacional do índice de faltas (US4, US5, US6).
- [x] **Etapa 2.3:** Endpoints analíticos (`/api/indices`, `/api/indices/risco`, `/api/relatorios/periodo`).
- [x] **Etapa 3:** Desenvolvimento da interface frontend (Separado em `frontend/`, HTML5 semântico, CSS puro modular minimalista, Dark/White Mode, abas dinâmicas, prevenção de falso positivo no OCR).
- [x] **Etapa 3.2:** Modularização do Frontend (CSS e JS ES Modules), Agenda Mensal com modais (Criar, Detalhes, Editar e Alterar Presenças) e Filtro de Relatórios no formato `DD/MM/AAAA`.
- [x] **Etapa 4:** Autenticação JWT e Controle de Acesso por Perfis (`ADMIN` e `VISITANTE`/Docente) com gestão de usuários e painel individual.
- [x] **Etapa 5:** Migração completa do Frontend para **React + Vite**, geração/cópia de senha aleatória no cadastro de docentes, solicitação e validação de justificativas de faltas, consulta/edição de presenças por docente e exclusão de reuniões no histórico.

---

## 6. Como Executar Localmente

### Pré-requisitos
- Node.js 20+ (Recomendado 24+)
- Docker e Docker Compose instalados e em execução

### Passo a Passo

1. **Subir o banco PostgreSQL:**
   ```bash
   docker compose up -d
   ```

2. **Instalação das dependências e build do frontend:**
   ```bash
   npm install
   npm --prefix frontend install
   npm run build:frontend
   ```

3. **Opção A: Executar via Servidor Integrado (Produção / `http://localhost:3000`):**
   ```bash
   npm start
   # ou em modo watch no backend:
   npm run dev:backend
   ```
   - O servidor iniciará em `http://localhost:3000` e servirá automaticamente o bundle compilado em `frontend/dist/`.

4. **Opção B: Executar Frontend (Vite HMR) e Backend Separadamente (Desenvolvimento):**
   ```bash
   npm run dev
   ```
   - **Backend:** `http://localhost:3000/api` (`npm run dev:backend`).
   - **Frontend (Vite):** servidor de desenvolvimento com hot-reload (`npm run dev:frontend`) e proxy para `/api`.

---

## 7. Execução dos Testes Automatizados (TDD)

Os testes foram desenvolvidos seguindo **Test-Driven Development (TDD)** e estão concentrados no `backend/test/`:

```bash
# Executar suíte de testes completa
npm test

# Executar testes em modo observador contínuo (watch)
npm run test:watch
```

**Cobertura das Suítes de Teste:**
- **Autenticação & Usuários (RBAC):** Testes em `test/usuarios.test.js` cobrindo login JWT, perfis `ADMIN` e `VISITANTE`, bloqueio de rotas e CRUD de usuários.
- **Docentes (US1) & Colegiados (3NF):** Testes em `test/docentes.test.js` e `test/colegiados.test.js` cobrindo criação atômica, unicidade SIAPE, filtros por colegiado, busca textual, atualização, exclusão e vínculo assistido de OCR.
- **Reuniões, Atas & Alteração de Presenças (US2):** Testes em `test/reunioes.test.js` e `test/presencas_alteracao.test.js` cobrindo ciclo de vida de reuniões, agendamento, conclusão, lançamento e edição atômica de chamadas com recálculo de índices.
- **Assiduidade, Alertas & Filtro de Período (US3, US4, US5, US6):** Testes em `test/indices.test.js` e `test/relatorios_filtro_periodo.test.js` cobrindo cálculo de taxas, filtro por período `DD/MM/AAAA` e `YYYY-MM-DD`, histórico permanente de infração (3 faltas) e alerta preventivo de risco (2 faltas).
- **Módulo OCR Local & Imagem Real:** Testes em `test/ocr.test.js` e `test/ocr_real_image.test.js` cobrindo parsing de cabeçalho, heurísticas de assinatura/afastamento, reconciliação SQL, segregação de falsos positivos e leitura sobre folha real da UFPB (`test/img/teste1.png`).
- **Agenda, Modais e Modularização Frontend:** Testes em `test/agenda_html.test.js`, `test/agenda_css.test.js`, `test/agenda_js.test.js`, `test/agenda_modais.test.js`, `test/css_modular.test.js` e `test/js_modular.test.js`.


---

## 8. Documentação da API REST

### Base URL: `http://localhost:3000/api`

> **Autenticação:** Rotas protegidas exigem o cabeçalho `Authorization: Bearer <token>` obtido via `POST /api/auth/login`.

---

### 🔹 Autenticação (`/api/auth`)

#### 1. Login
- **Método:** `POST /api/auth/login` *(Pública)*
- **Corpo da Requisição (JSON):**
  ```json
  {
    "email": "admin@spd.local",
    "senha": "admin123"
  }
  ```
- **Respostas:**
  - `200 OK`: Retorna `token` JWT (validade `8h`) e objeto `usuario` (`id`, `nome`, `email`, `role`, `docente_id`).
  - `400 Bad Request`: E-mail ou senha ausentes.
  - `401 Unauthorized`: Credenciais inválidas ou usuário desativado (`ativo = false`).

#### 2. Consultar Sessão Atual
- **Método:** `GET /api/auth/me` *(Autenticada)*
- **Resposta:**
  - `200 OK`: Dados do usuário autenticado e, quando perfil `VISITANTE`, os dados do docente vinculado (`docente_nome`, `docente_siape`, `docente_colegiado_id`).

---

### 🔹 Usuários e Perfis (`/api/usuarios`) — Restrito a `ADMIN`

Todas as rotas deste recurso exigem token válido com perfil `ADMIN` (`403 Forbidden` para `VISITANTE`).

#### 1. Criar Usuário
- **Método:** `POST /api/usuarios`
- **Corpo da Requisição (JSON):**
  ```json
  {
    "nome": "Prof. Alan Turing",
    "email": "alan.turing@ufpb.br",
    "senha": "senha_segura",
    "role": "VISITANTE",
    "docente_id": 1
  }
  ```
  *(Para `role: "VISITANTE"`, o campo `docente_id` é obrigatório e validado na tabela `docente`).*
- **Respostas:** `201 Created`, `400 Bad Request`, `404 Not Found` (docente inexistente), `409 Conflict` (e-mail já cadastrado).

#### 2. Listar Usuários
- **Método:** `GET /api/usuarios`
- **Resposta:** `200 OK` com lista de usuários e dados básicos do docente vinculado (sem expor `senha_hash`).

#### 3. Atualizar / Desativar Usuário
- **Método:** `PUT /api/usuarios/:id`
- **Descrição:** Permite atualizar `nome`, status `ativo` (`true`/`false`) ou redefinir `senha`.

#### 4. Excluir Usuário
- **Método:** `DELETE /api/usuarios/:id`

#### 5. Acessos e Justificativas de Visitantes
- **Método:** `GET /api/usuarios/visitantes-atividade`
- **Descrição:** Retorna os registros de login dos usuários `VISITANTE` (tabela `visitante_atividade`) e o histórico de justificativas de faltas enviadas com status (`PENDENTE`, `APROVADA`, `REJEITADA`).

---

### 🔹 Docentes (`/api/docentes`)

#### 1. Criar Docente
- **Método:** `POST /api/docentes`
- **Descrição:** Cadastra um novo docente no colegiado especificado e provisiona de forma atômica seu registro na tabela `indice_faltas_docente` com valores zerados.
- **Corpo da Requisição (JSON):**
  ```json
  {
    "nome": "Prof. Alan Turing",
    "siape": "1234567",
    "colegiado_id": 1
  }
  ```
- **Respostas:**
  - `201 Created`:
    ```json
    {
      "id": 1,
      "nome": "Prof. Alan Turing",
      "siape": "1234567",
      "colegiado_id": 1,
      "created_at": "2026-10-26T12:00:00.000Z",
      "updated_at": "2026-10-26T12:00:00.000Z"
    }
    ```
  - `400 Bad Request`: Campos obrigatórios ausentes ou colegiado inexistente.
  - `409 Conflict`: Já existe um docente com o mesmo SIAPE.

---

#### 2. Listar Docentes
- **Método:** `GET /api/docentes`
- **Query Parameters:**
  - `colegiado_id` *(opcional)*: Filtra docentes pertencentes ao colegiado informado. Ex.: `?colegiado_id=1`
  - `search` *(opcional)*: Busca parcial insensível a maiúsculas por nome ou SIAPE. Ex.: `?search=Turing`
- **Resposta:**
  - `200 OK`:
    ```json
    [
      {
        "id": 1,
        "nome": "Prof. Alan Turing",
        "siape": "1234567",
        "colegiado_id": 1,
  /     "colegiado_nome": "Colegiado de Engenharia de Software",
        "created_at": "2026-10-26T12:00:00.000Z",
        "updated_at": "2026-10-26T12:00:00.000Z"
      }
    ]
    ```

---

#### 3. Obter Docente por ID
- **Método:** `GET /api/docentes/:id`
- **Respostas:**
  - `200 OK`: Detalhes completos do docente com o nome do colegiado.
  - `404 Not Found`: Docente não localizado.
  - `400 Bad Request`: ID não numérico.

---

#### 4. Atualizar Docente
- **Método:** `PUT /api/docentes/:id`
- **Corpo da Requisição (JSON):**
  ```json
  {
    "nome": "Prof. Alan Mathison Turing",
    "siape": "1234567",
    "colegiado_id": 1
  }
  ```
  *(Também aceita `"novo_colegiado_nome": "Nome do Colegiado"` caso o usuário selecione a opção de criar um novo colegiado na edição).*
- **Respostas:**
  - `200 OK`: Dados do docente atualizados.
  - `400 Bad Request`: Colegiado inexistente ou ID inválido.
  - `404 Not Found`: Docente inexistente.
  - `409 Conflict`: Conflito se o novo SIAPE já estiver em uso por outro docente.

---

#### 5. Excluir Docente
- **Método:** `DELETE /api/docentes/:id`
- **Descrição:** Remove o docente e, por integridade referencial em cascata (`ON DELETE CASCADE`), remove o seu histórico em `indice_faltas_docente`.
- **Respostas:**
  - `200 OK`: `{"message": "Docente removido com sucesso."}`
  - `404 Not Found`: Docente inexistente.

---

### 🔹 Colegiados (`/api/colegiados`) - Seletor e Normalização (3NF)

Para garantir a integridade e evitar inconsistências de digitação (ex: *"Eng. de Software"*, *"Engenharia de Software"*), o sistema exige que todo docente aponte para uma chave estrangeira normalizada `colegiado_id`. 

O frontend utiliza um **campo seletor (`<select>`) dinâmico** com uma opção especial **"+ Adicionar novo colegiado"**.

#### 1. Listar Colegiados (Popular Seletor)
- **Método:** `GET /api/colegiados`
- **Descrição:** Retorna a lista de todos os colegiados ordenados alfabeticamente para popular o campo seletor do formulário.
- **Resposta:**
  - `200 OK`:
    ```json
    [
      { "id": 2, "nome": "Colegiado de Ciência da Computação", "created_at": "..." },
      { "id": 1, "nome": "Colegiado de Engenharia de Software", "created_at": "..." }
    ]
    ```

#### 2. Cadastrar Novo Colegiado
- **Método:** `POST /api/colegiados`
- **Corpo da Requisição (JSON):**
  ```json
  {
    "nome": "Colegiado de Sistemas de Informação"
  }
  ```
- **Regras:**
  - Aplica `trim()` e valida preenchimento obrigatório.
  - Verifica unicidade *case-insensitive* (`LOWER(nome) = LOWER($1)`) para evitar duplicações sutis.
- **Respostas:**
  - `201 Created`: Colegiado criado com sucesso.
  - `400 Bad Request`: Nome não informado ou em branco.
  - `409 Conflict`: Colegiado com este nome já existe.

*(Nota: O endpoint `POST /api/docentes` também suporta o parâmetro `novo_colegiado_nome` diretamente, resolvendo ou criando o colegiado normalizado em transação atômica).*

---

### 🔹 Reuniões e Presenças (`/api/reunioes`)

Controla o ciclo de vida das reuniões de colegiado (agendamento, pautas, realização e atas de chamada com recálculo transacional do índice de faltas).

#### 1. Agendar Reunião
- **Método:** `POST /api/reunioes`
- **Corpo da Requisição (JSON):**
  ```json
  {
    "data": "2026-11-10",
    "horario": "14:00",
    "numero": 1,
    "tipo": "ORDINARIA",
    "pauta": "Aprovação do calendário e distribuição de disciplinas",
    "local_link": "Auditório Central / Google Meet",
    "colegiado_id": 1
  }
  ```
- **Respostas:**
  - `201 Created`: Reunião criada com status `AGENDADA`.
  - `400 Bad Request`: Campos obrigatórios ausentes ou colegiado inexistente.

#### 2. Listar Reuniões (Agenda e Linha do Tempo)
- **Método:** `GET /api/reunioes`
- **Query Parameters:**
  - `status` *(opcional)*: `AGENDADA` ou `CONCLUIDA` para alimentar as duas abas da agenda no frontend.
  - `colegiado_id` *(opcional)*: Filtra reuniões de um colegiado específico.
- **Resposta:**
  - `200 OK`: Lista de reuniões com dados do colegiado vinculados, ordenada cronologicamente decrescente.

#### 3. Obter Detalhes da Reunião e Quórum
- **Método:** `GET /api/reunioes/:id`
- **Resposta:**
  - `200 OK`: Detalhes da reunião, lista nominal de presenças e objeto consolidado de quórum:
    ```json
    {
      "id": 1,
      "data": "2026-11-10",
      "horario": "14:00:00",
      "numero": 1,
      "tipo": "ORDINARIA",
      "status": "CONCLUIDA",
      "colegiado_nome": "Colegiado de Engenharia de Software",
      "quorum": {
        "total": 3,
        "presentes": 1,
        "faltas": 1,
        "justificadas": 1
      },
      "presencas": [
        {
          "id": 1,
          "docente_id": 10,
          "docente_nome": "Prof. Alan Turing",
          "siape": "1001",
          "status": "PRESENTE",
          "justificativa": null
        }
      ]
    }
    ```

#### 4. Lançar Presenças da Ata (Mecanismo Transacional)
- **Método:** `POST /api/reunioes/:id/presencas`
- **Descrição:** Registra a chamada da reunião em transação atômica (`BEGIN ... COMMIT`), altera o status da reunião para `CONCLUIDA` e aciona o mecanismo de atualização do índice de faltas para cada docente:
  - **PRESENTE:** Reseta `faltas_consecutivas_atuais` para 0, incrementa presenças e convocações, recalcula taxa.
  - **FALTA:** Incrementa `total_faltas`, `total_reunioes_convocadas` e `faltas_consecutivas_atuais`. Se atingir 2 faltas consecutivas, o docente entra em **Situação de Risco (US4)**. Se atingir 3 faltas consecutivas, marca a flag histórica **`atingiu_tres_faltas_historico = TRUE` (US5)**.
  - **JUSTIFICADA:** Encerra a sequência de faltas consecutivas (reseta `faltas_consecutivas_atuais` para 0) e incrementa justificativas e convocações.
- **Corpo da Requisição (JSON):**
  ```json
  {
    "presencas": [
      { "docente_id": 1, "status": "PRESENTE" },
      { "docente_id": 2, "status": "FALTA" },
      { "docente_id": 3, "status": "JUSTIFICADA", "justificativa": "Afastamento acadêmico" }
    ]
  }
  ```
- **Respostas:**
  - `200 OK`: Reunião concluída e índices atualizados com sucesso.
  - `404 Not Found`: Reunião inexistente.

#### 4.1. Alterar Lista de Presenças da Reunião (Restrito a `ADMIN`)
- **Método:** `PUT /api/reunioes/:id/presencas`
- **Descrição:** Atualiza os registros de presença de uma reunião já lançada de forma transacional, recalculando imediatamente os índices de assiduidade e alertas de todos os docentes afetados.

#### 5. Atualizar Dados da Reunião
- **Método:** `PUT /api/reunioes/:id`
- **Respostas:** `200 OK` com dados atualizados (pauta, link, etc.).

#### 6. Excluir Reunião
- **Método:** `DELETE /api/reunioes/:id`
- **Descrição:** Exclui a reunião e recalcula automaticamente o índice de faltas e taxas de todos os docentes afetados.
- **Respostas:** `200 OK`.

---

### 🔹 Índices e Relatórios Analíticos (`/api/indices` e `/api/relatorios`)

Módulo analítico que subsidia os painéis de controle, alertas visuais de risco para os secretários de colegiado e relatórios oficiais de prestação de contas.

#### 1. Consulta Consolidada dos Índices (Restrito a `ADMIN`)
- **Método:** `GET /api/indices`
- **Query Parameters:**
  - `colegiado_id` *(opcional)*: Filtra índices pelo colegiado.
  - `data_inicio` e `data_fim` *(opcionais)*: Filtra e recalcula dinamicamente os índices considerando apenas reuniões concluídas no período informado (aceita `DD/MM/AAAA` ou `YYYY-MM-DD`).

#### 1.1. Consulta Individual do Docente Logado (`VISITANTE`)
- **Método:** `GET /api/indices/me` *(Autenticada)*
- **Descrição:** Retorna exclusivamente o índice consolidado e o histórico de presenças/faltas do docente vinculado ao usuário logado (`req.usuario.docente_id`).
- **Respostas:**
  - `200 OK`: Métricas individuais do docente e situação de risco.
  - `400 Bad Request`: Usuário sem `docente_id` vinculado.
  - `404 Not Found`: Docente não encontrado.
- **Resposta:**
  - `200 OK`: Lista consolidada de métricas de todos os docentes com flags de risco e infração histórica:
    ```json
    [
      {
        "docente_id": 1,
        "nome": "Prof. Alan Turing",
        "siape": "1001",
        "colegiado_id": 1,
        "colegiado_nome": "Colegiado de Engenharia de Software",
        "total_reunioes_convocadas": 4,
        "total_presencas": 4,
        "total_faltas": 0,
        "total_justificadas": 0,
        "faltas_consecutivas_atuais": 0,
        "atingiu_tres_faltas_historico": false,
        "taxa_assiduidade_geral": "100.00",
        "em_situacao_risco": false,
        "ultima_atualizacao": "2026-10-26T12:00:00.000Z"
      }
    ]
    ```

#### 2. Filtro de Docentes em Situação de Risco (US4)
- **Método:** `GET /api/indices/risco`
- **Descrição:** Filtro direto que retorna exclusivamente os docentes com **2 ou mais faltas consecutivas**, indicando que uma falta na próxima reunião incorrerá em infração regimental.
- **Query Parameters:**
  - `colegiado_id` *(opcional)*: Filtra por colegiado.
- **Resposta:**
  - `200 OK`: Array de docentes em risco com mensagem de alerta parametrizada para badges no frontend:
    ```json
    [
      {
        "docente_id": 2,
        "nome": "Prof. Faltoso Santos",
        "siape": "1002",
        "colegiado_id": 1,
        "colegiado_nome": "Colegiado de Engenharia de Software",
        "faltas_consecutivas_atuais": 2,
        "em_situacao_risco": true,
        "alerta": "Alerta de Risco: Docente com faltas consecutivas. Risco iminente de infração regimental na próxima reunião."
      }
    ]
    ```

#### 3. Relatório Parametrizado por Período (US3 e US6) — Restrito a `ADMIN`
- **Método:** `GET /api/relatorios/periodo`
- **Descrição:** Realiza o cálculo dinâmico de assiduidade e volume de faltas considerando apenas as reuniões concluídas dentro do intervalo de datas especificado.
- **Query Parameters:**
  - `data_inicio` *(obrigatório)*: Data inicial no formato `YYYY-MM-DD` ou `DD/MM/AAAA`.
  - `data_fim` *(obrigatório)*: Data final no formato `YYYY-MM-DD` ou `DD/MM/AAAA`.
  - `colegiado_id` *(opcional)*: Filtro por colegiado.
- **Respostas:**
  - `200 OK`:
    ```json
    [
      {
        "docente_id": 1,
        "nome": "Prof. Alan Turing",
        "siape": "1001",
        "colegiado_id": 1,
        "colegiado_nome": "Colegiado de Engenharia de Software",
        "total_reunioes_periodo": 3,
        "total_presencas_periodo": 3,
        "total_faltas_periodo": 0,
        "total_justificadas_periodo": 0,
        "taxa_assiduidade_periodo": "100.00"
      }
    ]
    ```
  - `400 Bad Request`: Parâmetros de data ausentes ou `data_inicio` posterior a `data_fim`.

---

### 🔹 OCR e Leitura de Folha de Frequência (`/api/reunioes/ocr-*`)

Módulo de processamento óptico **100% local (Tesseract.js)** para digitalização e preenchimento assistido (*Human-in-the-Loop*) de atas de reuniões.

#### 1. Upload e Leitura da Folha de Frequência
- **Método:** `POST /api/reunioes/ocr-frequencia`
- **Content-Type:** `multipart/form-data`
- **Parâmetros:**
  - `imagem` *(obrigatório)*: Arquivo de imagem (JPG, PNG) ou PDF da folha de frequência digitalizada.
  - `colegiado_id` *(opcional)*: ID do colegiado para otimizar o cruzamento com o banco.
- **Processamento:**
  - Identifica no cabeçalho: número da reunião, tipo (Ordinária/Extraordinária), data e horário.
  - Varre as linhas da tabela identificando SIAPEs e nomes.
  - Infere o status:
    - Assinatura/rubrica presente $\rightarrow$ `PRESENTE`
    - Campo vazio ou traço $\rightarrow$ `FALTA`
    - Observações textuais (*"AFASTAMENTO"*, *"LICENÇA"*) $\rightarrow$ `JUSTIFICADA`
  - Reconcilia automaticamente com os docentes cadastrados no banco via chave `SIAPE`.
- **Resposta:**
  - `200 OK`:
    ```json
    {
      "sucesso": true,
      "cabecalho": {
        "numero": 31,
        "tipo": "ORDINARIA",
        "data": "2026-10-16",
        "horario": "14:00"
      },
      "presencas": [...],
      "reconhecidos": [
        {
          "docente_id": 1,
          "docente_nome": "Andréa Mendes Araújo",
          "siape": "17467132",
          "status": "PRESENTE",
          "cadastrado_no_sistema": true
        }
      ],
      "nao_encontrados": [
        {
          "docente_id": null,
          "nome_lido": "Juliana Nunes Abath Cananéa",
          "siape": null,
          "status": "FALTA",
          "cadastrado_no_sistema": false
        }
      ],
      "total_detectados": 2,
      "total_reconhecidos": 1,
      "total_nao_encontrados": 1
    }
    ```

#### 2. Processamento via Texto Bruto (Simulação/Testes)
- **Método:** `POST /api/reunioes/ocr-texto`
- **Corpo da Requisição (JSON):**
  ```json
  {
    "colegiado_id": 1,
    "texto": "31ª Reunião Ordinária 16/10/2026 14h\n01 Andréa Mendes 17467132 Assinatura"
  }
  ```

#### 3. Confirmação / Cadastro de Docente Lido pelo OCR (Prevenção de Falsos Positivos)
- **Método:** `POST /api/docentes/confirmar-ocr`
- **Descrição:** Permite ao usuário cadastrar instantaneamente no banco um docente detectado pelo OCR que não foi encontrado na base, evitando falsos positivos e permitindo já lançar sua presença na reunião.
- **Corpo da Requisição (JSON):**
  ```json
  {
    "nome": "Juliana Nunes Abath Cananéa",
    "siape": "3049581",
    "colegiado_id": 1,
    "reuniao_id": 10,
    "status_presenca": "FALTA",
    "justificativa": null
  }
  ```
- **Respostas:**
  - `201 Created`: Docente cadastrado, índice de faltas provisionado e presença vinculada à ata com recálculo imediato.

---

## 9. Histórico de Incrementos (Changelog)

### [Etapa 5 - Migração para React + Vite, Justificativas e Gestão de Presenças] - 14/11/2026
- **Migração do Frontend para React + Vite:**
  - Reestruturação completa de `frontend/js/` para componentes, contextos (`AuthContext`, `ThemeContext`) e páginas React em `frontend/src/` com build via Vite para `frontend/dist/` (servido automaticamente pelo Express em `http://localhost:3000`).
  - Alinhamento das classes CSS em todos os componentes (`Header`, `LoginScreen`, `AgendaPage`, `CadastrosPage`, `FrequenciaPage`, `PresencasPage`, `RelatoriosPage`, `VisitanteMinhasFaltasPage`, `AvisosJustificativas` e `ModalPresencasReuniao`).
- **Gestão de Senhas no Cadastro de Docentes:**
  - Botão para geração de senha aleatória no formulário de docente (`CadastrosPage`) e alerta pós-cadastro com botão para copiar a senha gerada.
- **Fluxo de Justificativas de Faltas:**
  - Coluna de ação e modal para o docente visitante solicitar justificativa de falta (`POST /api/indices/me/presencas/:presencaId/justificar`).
  - Painel de avisos de justificativas pendentes (`AvisosJustificativas`) para aprovação ou rejeição pelo administrador.
- **Consulta/Edição de Presenças por Docente e Exclusão no Histórico:**
  - Novos endpoints `GET /api/docentes/:id/presencas` e `PUT /api/docentes/:id/presencas` com recálculo transacional em `indice_faltas_docente`, acessíveis pelo botão **Presenças** na tabela de docentes (`CadastrosPage`).
  - Botão **Excluir** na listagem de reuniões (`PresencasPage` / `tbodyListaReunioes`).
- **Auditoria de Acessos e Justificativas de Visitantes:**
  - Tabela `visitante_atividade` em `init.sql` registrando logins (`authController.js`) e envios de justificativas (`indicesController.js`) de docentes visitantes.
  - Endpoint `GET /api/usuarios/visitantes-atividade` e nova aba **Acessos & Justificativas** (`VisitantesAtividadePage.jsx`) em `hero-actions-grid tabs-header` com filtros por tipo e busca textual.

### [Etapa 4 - Autenticação JWT, Perfis de Usuário (RBAC), Agenda e Filtro DD/MM/AAAA] - 13/11/2026
- **Autenticação e Perfis (`ADMIN` e `VISITANTE`):**
  - Criação da tabela `usuario` e enum `usuario_role` (`ADMIN`, `VISITANTE`) em `init.sql`, exigindo vínculo obrigatório (`docente_id`) para usuários visitantes.
  - Implementação de `authController.js`, `usuariosController.js`, `authMiddleware.js` (`autenticar`, `autorizar`, `autenticarOpcional`), `authRoutes.js` e `usuariosRoutes.js`.
  - Provisionamento automático do administrador padrão (`admin@spd.local`) na inicialização do banco.
  - Novo módulo `frontend/js/auth.js` com modal de login, persistência de token JWT (`spd_token`), `authFetch()` e alternância dinâmica de interface por perfil (`ADMIN` vs painel exclusivo **Minha Frequência** do `VISITANTE` via `GET /api/indices/me`).
- **Agenda Mensal e Alteração de Presenças:**
  - Nova aba **Agenda** com calendário mensal interativo e modais para criação, visualização de detalhes, edição de reuniões e alteração da lista de presenças (`PUT /api/reunioes/:id/presencas`).
- **Modularização do Frontend:**
  - Separação de `style.css` em 7 folhas temáticas (`frontend/css/`) e de `app.js` em módulos ES nativos (`frontend/js/`).
- **Relatórios com Filtro por Período (`DD/MM/AAAA`):**
  - Atualização dos campos `#filtroDataInicio` e `#filtroDataFim` para o padrão `DD/MM/AAAA` com máscara de digitação e normalização automática para consulta efetiva por período em `GET /api/indices` e `GET /api/relatorios/periodo`.

### [Etapa 3.1 - Detecção de Grade Sobel, Decomposição de Células e Reparo de OCR] - 26/10/2026
- **Interface Tabs Dinâmica:** Transformação do `hero-actions-grid` em cabeçalho interativo de abas (`Cadastrar Frequência`, `Presenças` e `Relatórios`), permitindo assumir a tela principal dinamicamente mantendo a identidade visual minimalista.
- **Detecção de Grade por Filtros de Sobel:** Implementação da função `detectarGradeSobel()` com convoluções de gradiente vertical ($S_x$) e horizontal ($S_y$) para isolar com precisão matemática as 4 colunas da folha (Ordem, Nome, SIAPE, Assinatura) e as linhas divisórias da grade.
- **Decomposição em Células:** Implementação de `decomporTabelaEmPartes()`, que mapeia caixas delimitadoras (`bounding boxes`) e métricas para cada célula individual de cada docente/servidor.
- **Detecção de Assinatura por Densidade de Tinta (*Stroke Density*):** Medição de pixels escuros nas células de assinatura, confirmando presença (`PRESENTE` vs `FALTA`) sem depender de OCR em traços cursivos.
- **Supressão de Linhas de Grade (*Inpainting*):** Mascaramento das barras verticais antes do Tesseract para eliminar caracteres parasitas como `|`, `[`, `]`, `I` que corrompiam números como `05` em `OS`.
- **Matriz de Reparação de Dígitos (`repararSiapeOcr`):** Correção automática de substituições fonéticas/visuais de OCR em SIAPEs (ex.: `TO7226` &rarr; `707226`, `S0269` &rarr; `50269`, `l048500` &rarr; `1048500`).
- **Testes Automatizados:** Suíte expandida para **56 testes automatizados** com 100% de aprovação no Vitest.

### [Etapa 3 - Separação Frontend & Backend e Página de Abertura] - 26/10/2026
- **Desacoplamento Arquitetural:** Separação explícita do projeto nas pastas `backend/` (API REST, DB, OCR, Vitest) e `frontend/` (HTML5, CSS3, JS).
- **Página de Abertura:** Header institucional com seletor de tema (Dark Mode e White Mode), botões de ação prioritária em destaque:
  1. **Cadastrar Frequência** (com suporte a upload OCR ou chamada manual);
  2. **Presenças** (histórico de reuniões e atas com quórum);
  3. **Relatórios** (indicadores de assiduidade, alertas de risco de 2 faltas consecutivas - US4, histórico permanente de infração de 3 faltas - US5 e filtro por período).
- **Diretrizes de Estilo Aplicadas:** Design minimalista, estritamente sem ícones, sólido (sem glassmorphism), paleta oficial `#284977` (azul), `#D0E0F7` (azul claro) e `#ff9900` (âmbar destaque).
- **Prevenção de Falsos Positivos Integrada:** Interface de conferência do OCR com cadastro assistido inline de novos docentes antes de persistir a ata.
- **Scripts Integrados:** Raiz com comandos convenientes para execução integrada (`npm run dev`) ou separada (`npm run dev:backend` e `npm run dev:frontend`), mantendo **52 testes automatizados** 100% aprovados.

### [Etapa 2.4.1 - Prevenção de Falsos Positivos e Confirmação de Docente OCR] - 26/10/2026
- **Prevenção de Falsos Positivos:** O retorno do OCR agora particiona explicitamente os membros em `reconhecidos` (docentes confirmados no banco) e `nao_encontrados` (nomes/SIAPEs lidos sem correspondência no banco).
- **Cadastro Assistido:** Implementação do endpoint `POST /api/docentes/confirmar-ocr` com associação atômica de colegiado, provisionamento de índice e lançamento opcional de presença na reunião em andamento.
- **Testes Automatizados:** Adicionados 4 testes para validação das listas e cadastro assistido, atingindo **52 testes automatizados** 100% aprovados.

### [Etapa 2.4 - OCR de Frequência] - 26/10/2026
- **Motor OCR Local:** Implementação do serviço `src/services/ocrService.js` com motor Tesseract.js (100% offline, seguro e gratuito).
- **Parsers Inteligentes:** Extração de cabeçalho (número, tipo, data e horário) e regras heurísticas para classificar assinaturas em `PRESENTE`, campos vazios em `FALTA` e registros como *"AFASTAMENTO"* em `JUSTIFICADA`.
- **Reconciliação SQL:** Cruzamento automático dos dados extraídos com a tabela `docente` por SIAPE e nome.
- **Endpoints:** `POST /api/reunioes/ocr-frequencia` (multipart) e `POST /api/reunioes/ocr-texto`.
- **Testes Automatizados (TDD):** Adicionados 6 testes em `test/ocr.test.js`, somando **48 testes automatizados** passando com sucesso.

### [Etapa 2.3] - 26/10/2026
- **Endpoints Analíticos:** Implementação de `GET /api/indices` (consolidação geral), `GET /api/indices/risco` (alerta preventivo de 2 faltas consecutivas - US4) e `GET /api/relatorios/periodo` (cálculo sob demanda de faltas e taxas por período - US3 e US6).
- **Testes Automatizados (TDD):** Implementação de 8 testes analíticos em `test/indices.test.js`, atingindo **42 testes automatizados** com 100% de aprovação.
- **Documentação:** Atualização do README.md com contratos e esquemas dos endpoints analíticos.

### [Etapa 2.2] - 26/10/2026
- **Mecanismo de Assiduidade e Índices:** Implementação do serviço `src/services/indicesService.js` com transação atômica para cálculo de convocações, presenças, faltas, justificativas, taxas percentuais e monitoramento de 2 faltas consecutivas (Risco - US4) e 3 faltas históricas (Infração - US5).
- **CRUD de Reuniões e Ata:** Implementação de `reunioesController.js` e `reunioesRoutes.js` com suporte a agendamento, listagem para Agenda/Timeline (`AGENDADA`/`CONCLUIDA`), detalhes com resumo de quórum e lançamento de chamada.
- **Testes Automatizados (TDD):** Implementação de 11 testes em `test/reunioes.test.js`, somando um total de **34 testes automatizados** passando com 100% de cobertura de regras de negócio.
- **Documentação:** README.md atualizado com os endpoints de reuniões, regras de quórum e changelog.

### [Etapa 2.1.1] - 26/10/2026
- **Normalização de Colegiados:** Implementação da regra do campo seletor dinâmico para controle de 3NF no cadastro de docentes.
- **Endpoints de Colegiados:** Criação de `GET /api/colegiados` (para popular o dropdown) e `POST /api/colegiados` (validação de unicidade case-insensitive).
- **Flexibilidade no Cadastro/Edição de Docentes:** `POST /api/docentes` e `PUT /api/docentes/:id` atualizados para aceitar `colegiado_id` existente OU `novo_colegiado_nome` de forma atômica.
- **Testes Automatizados:** Adicionados 8 novos testes (6 em `test/colegiados.test.js` e 2 em `test/docentes.test.js`), totalizando **23 testes automatizados** rodando em Vitest com 100% de aprovação.
- **Documentação:** README.md atualizado com os novos endpoints, exemplos de uso e regras de normalização.

### [Etapa 2.1] - 26/10/2026
- **Infraestrutura:** Criação de `docker-compose.yml` para PostgreSQL 16 e script DDL relacional `src/db/init.sql`.
- **Banco de Dados:** Conexão transacional com `pg.Pool` e auto-inicialização de schema.
- **Testes (TDD):** Implementação de 15 testes de integração com `Vitest` e `Supertest` para a US1.
- **API Docentes:** Controladores, rotas e regras de negócio para criação, listagem filtrada, consulta, atualização e exclusão em cascata.
- **Documentação:** Criação da documentação técnica e arquitetural consolidada.

