import { useEffect, useState } from 'react';

const SECOES_MANUAL = [
  {
    id: 'visao-geral',
    titulo: '1. Visão Geral & Acesso',
    conteudo: (
      <>
        <h4>Apresentação do Sistema</h4>
        <p>
          O <strong>Sistema de Presença Docente (SPD)</strong> é destinada
          ao controle de reuniões de colegiado, registro de frequência docente (manual ou automatizado por
          <strong> OCR</strong> de atas e listas de presença escaneadas), acompanhamento de justificativas
          de ausência e geração de alertas preventivos de faltas consecutivas.
        </p>

        <h4>Formas de Acesso e Login</h4>
        <ul>
          <li>
            <strong>Via Portal Gateway:</strong> Acesse o Portal Gateway e clique em{' '}
            <em>Acessar SPD</em> para abrir o sistema, ou utilize seu token de sessão quando disponível.
          </li>
          <li>
            <strong>Login Direto no SPD:</strong> Informe seu <strong>E-mail institucional</strong> (ex.:{' '}
            <code>docente@ufpb.br</code>) ou sua matrícula <strong>SIAPE</strong> (7 dígitos) e sua{' '}
            <strong>Senha</strong>, depois clique em <strong>Entrar no Sistema</strong>.
          </li>
        </ul>

        <h4>Perfis de Usuário</h4>
        <ul>
          <li>
            <strong>Administrador (ADMIN):</strong> Chefia de departamento, coordenação de colegiado e
            secretaria acadêmica. Possui acesso completo às 6 abas administrativas (OCR, chamada manual,
            histórico, agenda mensal, relatórios analíticos, cadastros de colegiados/docentes e auditoria).
          </li>
          <li>
            <strong>Docente (VISITANTE):</strong> Professores membros de colegiado. Possui acesso ao painel
            individual com 2 abas: <em>Minhas Faltas</em> (com envio de justificativas) e{' '}
            <em>Próximas Reuniões</em>.
          </li>
        </ul>

        <h4>Recursos do Cabeçalho</h4>
        <ul>
          <li>
            <strong>Portal Gateway:</strong> Retorna ao Portal Integrado de Sistemas Acadêmicos (SPD · ED ·
            Sistema-ETS).
          </li>
          <li>
            <strong>Manual do Usuário:</strong> Abre este guia rápido em qualquer tela do sistema.
          </li>
          <li>
            <strong>Modo Escuro / Modo Claro:</strong> Alterna o tema visual de alto contraste.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'guia-admin',
    titulo: '2. Guia do Administrador',
    conteudo: (
      <>
        <h4>Painel de Indicadores e Avisos de Justificativas</h4>
        <p>
          No topo da tela do Administrador são exibidos 3 indicadores em tempo real:{' '}
          <strong>Total de Docentes</strong>, <strong>Reuniões Concluídas</strong> e{' '}
          <strong>Docentes em Situação de Risco</strong>. Sempre que um docente enviar uma justificativa de
          falta, um quadro de aviso aparecerá acima das abas permitindo <strong>Validar (Justificar)</strong>{' '}
          ou <strong>Rejeitar</strong> o pedido com um clique.
        </p>

        <h4>Aba 1: Cadastrar Frequência (OCR ou Manual)</h4>
        <ul>
          <li>
            <strong>Importar Imagem Presença (OCR):</strong> Arraste ou selecione uma imagem (<code>.png</code>,{' '}
            <code>.jpg</code>) ou <code>.pdf</code> da folha de presença assinada. O sistema abre a visão
            dividida com o documento original à esquerda (com zoom) e a tabela de conferência à direita.
            Docentes não encontrados ficam destacados para vínculo rápido ou cadastro imediato (
            <strong>+ Cadastrar</strong>).
          </li>
          <li>
            <strong>+ Nova Reunião (Manual):</strong> Selecione o Colegiado para carregar automaticamente
            todos os docentes vinculados, informe Nº da Reunião, Data (<code>DD/MM/AAAA</code>), Horário e
            Tipo (<em>Ordinária</em> ou <em>Extraordinária</em>), marque <code>PRESENTE</code>,{' '}
            <code>FALTA</code> ou <code>JUSTIFICADA</code> e clique em{' '}
            <strong>Confirmar e Salvar Presenças</strong>.
          </li>
        </ul>

        <h4>Aba 2: Presenças (Histórico de Reuniões)</h4>
        <p>
          Lista todas as reuniões registradas. Na coluna <em>Ações</em>, você pode clicar em{' '}
          <strong>Editar</strong> para alterar a presença ou justificativa de qualquer docente na reunião,{' '}
          <strong>Imagem</strong> para ver a folha escaneada original, <strong>Ata</strong> para consultar a
          pauta/documento ou <strong>Excluir</strong> para remover a reunião.
        </p>

        <h4>Aba 3: Agenda Mensal</h4>
        <p>
          Calendário mensal interativo com filtro por colegiado. Clique em qualquer dia ou em{' '}
          <strong>+ Nova Reunião</strong> para agendar uma sessão futura informando data, horário, local/link
          e pauta. Ao clicar sobre uma reunião no calendário, você pode ver detalhes, editar dados ou clicar
          em <strong>Lançar Presenças</strong>.
        </p>

        <h4>Aba 4: Relatórios Consolidados</h4>
        <p>
          Exibe convocações, presenças, faltas, faltas consecutivas, taxa de assiduidade (%) e a situação de
          cada docente (<strong>Regular</strong>, <strong>Atenção</strong> ou{' '}
          <strong>Alerta Punição</strong>), permitindo filtrar por período (Data Início e Data Fim).
        </p>

        <h4>Aba 5: Colegiados &amp; Docentes</h4>
        <ul>
          <li>
            <strong>Colegiados:</strong> Crie, renomeie ou exclua colegiados e acompanhe o total de docentes
            e reuniões de cada um.
          </li>
          <li>
            <strong>Docentes:</strong> Cadastre docentes com geração automática ou manual de senha (com botão{' '}
            <strong>Copiar senha</strong>), consulte/edite o histórico individual clicando em{' '}
            <strong>Presenças</strong>, ou selecione múltiplos docentes para transferir de colegiado ou
            excluir em massa.
          </li>
        </ul>

        <h4>Aba 6: Acessos &amp; Justificativas</h4>
        <p>
          Histórico de auditoria contendo todos os logins realizados por docentes e todas as justificativas
          de falta enviadas, com filtro por tipo e busca textual.
        </p>
      </>
    ),
  },
  {
    id: 'guia-docente',
    titulo: '3. Guia do Docente (Visitante)',
    conteudo: (
      <>
        <h4>Aba 1: Minhas Faltas e Índice de Assiduidade</h4>
        <p>
          Ao acessar o SPD com seu SIAPE ou e-mail, o docente visualiza seus 4 indicadores individuais no
          topo: <strong>Minhas Presenças</strong>, <strong>Minhas Faltas</strong>,{' '}
          <strong>Faltas Consecutivas</strong> e <strong>Taxa de Assiduidade (%)</strong>.
        </p>
        <ul>
          <li>
            <strong>Alerta Preventivo:</strong> Caso atinja 2 faltas consecutivas, um aviso amarelo será
            exibido alertando sobre o risco regimental antes da próxima reunião.
          </li>
          <li>
            <strong>Como Justificar uma Falta:</strong> Na tabela <em>Histórico Individual por Reunião</em>,
            localize a reunião com status <code>FALTA NÃO JUSTIFICADA</code> e clique no botão{' '}
            <strong>Justificar Falta</strong>. Descreva o motivo (ex.: atestado médico, participação em
            banca, congresso) e clique em <strong>Enviar para Validação</strong>.
          </li>
          <li>
            <strong>Acompanhamento:</strong> O status ficará como <code>AGUARDANDO VALIDAÇÃO</code> até a
            análise do Administrador. Se aprovada, passa automaticamente para{' '}
            <code>FALTA JUSTIFICADA</code> e deixa de contar como falta.
          </li>
        </ul>

        <h4>Aba 2: Próximas Reuniões</h4>
        <p>
          Lista todas as reuniões futuras agendadas para o colegiado, incluindo Número da Reunião, Data,
          Horário, Tipo (Ordinária/Extraordinária), Local ou Link da sala virtual e Pauta.
        </p>
      </>
    ),
  },
  {
    id: 'regras-faq',
    titulo: '4. Regras de Assiduidade & FAQ',
    conteudo: (
      <>
        <h4>Regras Institucionais de Cálculo</h4>
        <ul>
          <li>
            <strong>Taxa de Assiduidade:</strong> Calculada pela fórmula{' '}
            <code>(Total de Presenças / Total de Reuniões Convocadas) × 100</code>.
          </li>
          <li>
            <strong>Faltas Justificadas:</strong> Não contabilizam como falta não justificada e
            encerram a sequência atual de faltas consecutivas (ocorrências anteriores permanecem
            registradas na sub-aba <em>Ocorrências de Faltas Consecutivas</em> em Relatórios).
          </li>
          <li>
            <strong>Situação de Risco (2 Faltas Consecutivas):</strong> Emite alerta preventivo para o
            administrador e para o docente antes que ocorra a 3ª ausência.
          </li>
          <li>
            <strong>Histórico de Infração (3 Faltas):</strong> Registra o indicador de{' '}
            <em>Alerta Punição</em> no relatório consolidado do colegiado.
          </li>
        </ul>

        <h4>Perguntas Frequentes (FAQ)</h4>
        <ul>
          <li>
            <strong>Esqueci minha senha de docente. Como recuperar?</strong> Solicite ao Administrador do
            colegiado que acesse a aba <em>Colegiados &amp; Docentes</em>, clique em <em>Editar</em> no seu
            cadastro e gere uma nova senha.
          </li>
          <li>
            <strong>Um professor apareceu destacado como "não encontrado" no OCR. O que fazer?</strong> Você
            pode vinculá-lo a um docente já cadastrado na lista suspensa da própria linha ou clicar em{' '}
            <strong>+ Cadastrar</strong> para criá-lo instantaneamente.
          </li>
          <li>
            <strong>Como corrigir uma presença lançada por engano?</strong> Acesse a aba <em>Presenças</em>{' '}
            (ou clique em <em>Presenças</em> na linha do docente na aba <em>Colegiados &amp; Docentes</em>),
            clique em <strong>Editar</strong>, altere o status e salve. Todos os índices são recalculados na
            hora.
          </li>
        </ul>
      </>
    ),
  },
];

export default function ModalManualUsuario({ aberto, onClose }) {
  const [abaAtiva, setAbaAtiva] = useState('visao-geral');

  useEffect(() => {
    if (!aberto) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [aberto, onClose]);

  if (!aberto) return null;

  const secaoAtual = SECOES_MANUAL.find((s) => s.id === abaAtiva) || SECOES_MANUAL[0];

  return (
    <div
      id="modalManualUsuario"
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tituloModalManualUsuario"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog modal-dialog-large">
        <div className="modal-header">
          <div className="modal-title-with-badge">
            <h3 id="tituloModalManualUsuario" className="modal-title">
              Manual do Usuário — SPD
            </h3>
            <span className="badge-text badge-presente">Guia Rápido</span>
          </div>
          <button
            type="button"
            className="btn-close-modal"
            id="btnFecharModalManual"
            aria-label="Fechar manual do usuário"
            onClick={onClose}
          >
            &times;
          </button>
        </div>

        <div className="modal-body">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginBottom: '1.25rem',
              borderBottom: '1px solid var(--border-color)',
              paddingBottom: '0.75rem',
            }}
          >
            {SECOES_MANUAL.map((sec) => (
              <button
                key={sec.id}
                type="button"
                className={abaAtiva === sec.id ? 'btn-primary' : 'btn-secondary'}
                style={{ padding: '0.45rem 0.85rem', fontSize: '0.88rem' }}
                onClick={() => setAbaAtiva(sec.id)}
              >
                {sec.titulo}
              </button>
            ))}
          </div>

          <div
            className="manual-usuario-content"
            style={{
              maxHeight: '60vh',
              overflowY: 'auto',
              lineHeight: 1.6,
              fontSize: '0.94rem',
              paddingRight: '0.5rem',
            }}
          >
            {secaoAtual.conteudo}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-primary" onClick={onClose}>
            Fechar Manual
          </button>
        </div>
      </div>
    </div>
  );
}
