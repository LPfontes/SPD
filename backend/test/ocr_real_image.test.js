import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pool, { initDatabase, closeDatabase } from '../src/db/index.js';
import { processarImagemFrequencia, detectarGradeSobel } from '../src/services/ocrService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Teste de OCR com Imagem Real da UFPB (test/img/teste1.png)', () => {
  let colegiadoId;
  const imagePath = path.join(__dirname, 'img', 'teste1.png');

  beforeAll(async () => {
    await initDatabase();

    // Cria o colegiado detectado no documento
    const colRes = await pool.query(
      `INSERT INTO colegiado (nome) VALUES ($1)
       ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome
       RETURNING id;`,
      ['Colegiado do Departamento de Registro, Promoção e Assistência à Saúde (DRPAS)']
    );
    colegiadoId = colRes.rows[0].id;

    // Cadastra a totalidade dos 25 docentes e 2 TAEs presentes na folha oficial da imagem teste1.png
    const docentesAmostra = [
      { nome: 'Andréa Mendes Araújo', siape: '17467132' },
      { nome: 'Ângela Amorim de Araújo', siape: '25260118' },
      { nome: 'Anna Cláudia Freire de Araújo Patrício', siape: '1048500' },
      { nome: 'Anne Karoline Cândido Araújo', siape: '1063380' },
      { nome: 'Betânia Maria Pereira dos Santos', siape: '23007873' },
      { nome: 'Eugênio de Carvalho Saraiva', siape: '1226923' },
      { nome: 'Fernanda Maria Chianca da Silva', siape: '22226989' },
      { nome: 'Flavia Danielli Martins Lima', siape: '1356768' },
      { nome: 'Gracimary Alves Teixeira', siape: '1839262' },
      { nome: 'Ivanilda Lacerda Pedrosa', siape: '14205471' },
      { nome: 'Ismênia Mangueira Soares', siape: '2675125' },
      { nome: 'Jairo de Pontes Gomes', siape: '2638277' },
      { nome: 'Joana Darc Lyra Batista', siape: '1135972' },
      { nome: 'Juliana Nunes Abath Cananéa', siape: 'SEM-SIAPE-14' },
      { nome: 'Kalina Costa de Oliveira Dias', siape: '1562296' },
      { nome: 'Marcella Costa Souto Duarte', siape: '30466608' },
      { nome: 'Márcia Rique Carício', siape: '17342046' },
      { nome: 'Márcia Virgínia Di Lorenzo Florêncio', siape: '24727926' },
      { nome: 'Maria Aparecida Tavares Fialho Bezerra', siape: '50269' },
      { nome: 'Mariza de Oliveira Pinheiro', siape: '707226' },
      { nome: 'Marisa Demarzo', siape: '1303611' },
      { nome: 'Nathalia Costa Gonzaga Saraiva', siape: '1173648' },
      { nome: 'Sandra Cristina Moraes de Souza', siape: '1739342' },
      { nome: 'Simone Helena dos Santos Oliveira', siape: '1222702' },
      { nome: 'Verbena Santos Araújo', siape: '1056859' },
      { nome: 'Aline Paiva Feitosa', siape: '1759079' },
      { nome: 'Liana Oliveira Biam', siape: '1761550' },
    ];

    for (const doc of docentesAmostra) {
      const resDoc = await pool.query(
        `INSERT INTO docente (nome, siape, colegiado_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (siape) DO UPDATE SET nome = EXCLUDED.nome
         RETURNING id;`,
        [doc.nome, doc.siape, colegiadoId]
      );

      await pool.query(
        `INSERT INTO indice_faltas_docente (docente_id) VALUES ($1)
         ON CONFLICT (docente_id) DO NOTHING;`,
        [resDoc.rows[0].id]
      );
    }
  });

  afterAll(async () => {
    await closeDatabase();
  });

  it('deve processar o arquivo teste1.png e extrair corretamente o cabeçalho oficial da 31ª Reunião Ordinária', async () => {
    expect(fs.existsSync(imagePath)).toBe(true);

    const imageBuffer = fs.readFileSync(imagePath);
    const resultado = await processarImagemFrequencia(imageBuffer, colegiadoId);

    // Validações do Cabeçalho extraído da imagem teste1.png
    expect(resultado.cabecalho).toBeDefined();
    expect(resultado.cabecalho.numero).toBe(31);
    expect(resultado.cabecalho.tipo).toBe('ORDINARIA');
    expect(resultado.cabecalho.data).toBe('2026-10-16');
    expect(resultado.cabecalho.horario).toBe('14:00');
    expect(resultado.cabecalho.colegiado_detectado).toMatch(/DRPAS|REGISTRO/i);

    // Valida que ao menos um docente/servidor foi detectado na folha
    expect(resultado.total_detectados).toBeGreaterThan(0);
    expect(resultado.texto_bruto_ocr).toContain('UNIVERSIDADE FEDERAL DA PARAÍBA');
    expect(resultado.texto_bruto_ocr).toContain('31º Reunião Ordinária');

    // Valida que a detecção de grade por Sobel operou com sucesso
    expect(resultado.grade_tabela).toBeDefined();
    expect(resultado.grade_tabela.detectada).toBe(true);
    expect(resultado.grade_tabela.colunas).toBeDefined();
    expect(resultado.grade_tabela.colunas.ordem.x1).toBeLessThan(resultado.grade_tabela.colunas.nome.x1);
    expect(resultado.grade_tabela.colunas.nome.x1).toBeLessThan(resultado.grade_tabela.colunas.siape.x1);
    expect(resultado.grade_tabela.colunas.siape.x1).toBeLessThan(resultado.grade_tabela.colunas.assinatura.x1);
    expect(resultado.grade_tabela.total_linhas).toBeGreaterThan(20);
  }, 30000); // Timeout estendido para OCR

  it('deve identificar as colunas e densidades de assinatura usando detectarGradeSobel diretamente', async () => {
    const imageBuffer = fs.readFileSync(imagePath);
    const analise = await detectarGradeSobel(imageBuffer);

    expect(analise.gradeDetectada).toBe(true);
    expect(analise.colunas).toBeDefined();
    expect(analise.divisoriasVerticais.length).toBeGreaterThanOrEqual(4);
    expect(analise.divisoriasHorizontais.length).toBeGreaterThan(20);
    expect(analise.assinaturasPorLinha.length).toBeGreaterThan(20);
    expect(analise.bufferSemLinhas).toBeInstanceOf(Buffer);

    // Valida que ao menos uma assinatura foi detectada e que há linhas sem assinatura (faltas)
    const comAssinatura = analise.assinaturasPorLinha.filter((l) => l.tem_assinatura);
    const semAssinatura = analise.assinaturasPorLinha.filter((l) => !l.tem_assinatura);
    expect(comAssinatura.length).toBeGreaterThan(0);
    expect(semAssinatura.length).toBeGreaterThan(0);
  });
});
