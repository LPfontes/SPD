-- Esquema Relacional do Sistema de Gestão e Assiduidade de Colegiado (SPD)

CREATE TABLE IF NOT EXISTS colegiado (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS docente (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(255) NOT NULL,
    siape VARCHAR(50) NOT NULL UNIQUE,
    colegiado_id INTEGER NOT NULL REFERENCES colegiado(id) ON DELETE RESTRICT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

DO $$ BEGIN
    CREATE TYPE reuniao_tipo AS ENUM ('ORDINARIA', 'EXTRAORDINARIA');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE reuniao_status AS ENUM ('AGENDADA', 'CONCLUIDA', 'CANCELADA');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS reuniao (
    id SERIAL PRIMARY KEY,
    data DATE NOT NULL,
    horario TIME NOT NULL,
    numero INTEGER NOT NULL,
    tipo reuniao_tipo NOT NULL DEFAULT 'ORDINARIA',
    status reuniao_status NOT NULL DEFAULT 'AGENDADA',
    pauta TEXT,
    local_link VARCHAR(255),
    colegiado_id INTEGER NOT NULL REFERENCES colegiado(id) ON DELETE RESTRICT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

DO $$ BEGIN
    CREATE TYPE presenca_status AS ENUM ('PRESENTE', 'FALTA', 'JUSTIFICADA');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS presenca (
    id SERIAL PRIMARY KEY,
    docente_id INTEGER NOT NULL REFERENCES docente(id) ON DELETE CASCADE,
    reuniao_id INTEGER NOT NULL REFERENCES reuniao(id) ON DELETE CASCADE,
    status presenca_status NOT NULL,
    justificativa TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_docente_reuniao UNIQUE(docente_id, reuniao_id)
);

CREATE TABLE IF NOT EXISTS indice_faltas_docente (
    docente_id INTEGER PRIMARY KEY REFERENCES docente(id) ON DELETE CASCADE,
    total_reunioes_convocadas INTEGER NOT NULL DEFAULT 0,
    total_presencas INTEGER NOT NULL DEFAULT 0,
    total_faltas INTEGER NOT NULL DEFAULT 0,
    total_justificadas INTEGER NOT NULL DEFAULT 0,
    faltas_consecutivas_atuais INTEGER NOT NULL DEFAULT 0,
    atingiu_tres_faltas_historico BOOLEAN NOT NULL DEFAULT FALSE,
    taxa_assiduidade_geral NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    ultima_atualizacao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Perfis de Acesso de Usuários (RBAC)
DO $$ BEGIN
    CREATE TYPE usuario_role AS ENUM ('ADMIN', 'VISITANTE');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS usuario (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    senha_hash VARCHAR(255) NOT NULL,
    role usuario_role NOT NULL DEFAULT 'VISITANTE',
    docente_id INTEGER NULL REFERENCES docente(id) ON DELETE CASCADE,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_docente_visitante CHECK (
        (role = 'VISITANTE' AND docente_id IS NOT NULL) OR 
        (role = 'ADMIN')
    )
);

CREATE INDEX IF NOT EXISTS idx_usuario_email ON usuario(email);
CREATE INDEX IF NOT EXISTS idx_usuario_docente_id ON usuario(docente_id);

-- Colegiados padrão para testes e demonstração inicial
INSERT INTO colegiado (nome) VALUES 
    ('Colegiado de Engenharia de Software'),
    ('Colegiado de Ciência da Computação')
ON CONFLICT (nome) DO NOTHING;
