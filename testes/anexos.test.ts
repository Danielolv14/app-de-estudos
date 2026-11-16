// Como os arquivos vão para o Codex: fotos anexadas e o texto dos PDFs junto do pedido.
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { anexarParaCodex, escolherPaginas, faixas, juntarPaginas, LIMITE_TEXTO, lerPdf, separarPaginas, termos } from '../src/main/anexos'

const arquivo = (pasta: string, nome: string) => {
  const p = join(pasta, nome)
  writeFileSync(p, 'x')
  return p
}

describe('texto dos PDFs para o Codex', () => {
  it('guarda e lê de volta as páginas', () => {
    const paginas = ['Primeira página', 'Segunda\ncom duas linhas', '']
    expect(separarPaginas(juntarPaginas(paginas))).toEqual(paginas)
  })

  it('tira acentos e palavras vazias do tema', () => {
    expect(termos('Taxas relacionadas e derivação implícita, lista 3')).toEqual(['taxas', 'relacionadas', 'derivacao', 'implicita'])
  })

  it('escolhe as páginas que mais falam do tema, em ordem, até o limite', () => {
    const paginas = ['Sumário', 'Limites e continuidade', 'Derivadas: regra da cadeia', 'Mais regra da cadeia e derivadas', 'Integrais']
    expect(escolherPaginas(paginas, 'regra da cadeia', 1000)).toEqual([2, 3])
    expect(escolherPaginas(paginas, 'regra da cadeia', 30)).toEqual([2])
    // Sem tema ou sem nada do tema: as primeiras páginas.
    expect(escolherPaginas(paginas, '', 40)).toEqual([0, 1])
    expect(escolherPaginas(paginas, 'termodinâmica', 40)).toEqual([0, 1])
  })

  it('escreve as faixas de páginas contando de 1', () => {
    expect(faixas([0, 1, 2, 6, 9, 10])).toBe('1-3, 7, 10-11')
    expect(faixas([4])).toBe('5')
  })

  it('PDF pequeno vai inteiro, a foto vai anexada e o texto fica guardado ao lado do PDF', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'anexos-'))
    const pdf = arquivo(pasta, 'lista.pdf')
    const foto = arquivo(pasta, 'foto-1.jpg')
    let lidas = 0
    const ler = async () => {
      lidas++
      return ['Exercício 1: derive x³.', 'Exercício 2: integre 2x.']
    }
    const r = await anexarParaCodex('Resolva a lista.', { ler: [pdf, foto, join(pasta, 'sumiu.pdf')] }, ler)
    expect(r.imagens).toEqual([foto])
    expect(r.pedido.startsWith('Resolva a lista.')).toBe(true)
    expect(r.pedido).toContain('As fotos vão anexadas a esta mensagem, nesta ordem: "foto-1.jpg".')
    expect(r.pedido).toContain('=== Arquivo "lista.pdf" (2 páginas;')
    expect(r.pedido).toContain('--- página 2 ---\nExercício 2: integre 2x.')
    expect(r.pedido).not.toContain('PDF grande')
    expect(r.pedido).not.toContain('sumiu.pdf')
    expect(existsSync(`${pdf}.txt`)).toBe(true)
    // Da segunda vez, lê do .txt.
    await anexarParaCodex('De novo.', { ler: [pdf] }, ler)
    expect(lidas).toBe(1)
  })

  it('PDF grande demais vai só com as páginas do tema e diz onde está o texto completo', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'anexos-'))
    const livro = arquivo(pasta, 'livro.pdf')
    const enchimento = 'texto de outro assunto '.repeat(400)
    const paginas = Array.from({ length: 60 }, (_, i) => (i === 41 || i === 42 ? `Taxas relacionadas: exemplo ${i}. ${enchimento}` : `Capítulo ${i}. ${enchimento}`))
    const r = await anexarParaCodex('Monte a aula.', { ler: [livro], tema: 'taxas relacionadas' }, async () => paginas)
    expect(r.pedido).toContain('PDF grande: vão só as páginas 42-43, as que mais falam do tema.')
    expect(r.pedido).toContain(`O texto completo está em "${livro}.txt"`)
    expect(r.pedido).toContain('--- página 42 ---\nTaxas relacionadas: exemplo 41.')
    expect(r.pedido).not.toContain('--- página 1 ---')
    expect(r.pedido.length).toBeLessThan(LIMITE_TEXTO + 5000)
  })

  it('PDF escaneado (sem texto) vira um aviso para mandar como foto', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'anexos-'))
    const prova = arquivo(pasta, 'prova-antiga.pdf')
    const r = await anexarParaCodex('Imite esta prova.', { ler: [prova] }, async () => ['', ' ', ''])
    expect(r.pedido).toContain('=== Arquivo "prova-antiga.pdf" ===')
    expect(r.pedido).toContain('Este PDF não tem texto')
  })

  it('o material só para consultar não vai no pedido: vira o caminho do texto', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'anexos-'))
    const slides = arquivo(pasta, 'slides.pdf')
    const r = await anexarParaCodex('Dúvida do aluno.', { ler: [], consultar: [slides] }, async () => ['Slide 1', 'Slide 2'])
    expect(r.imagens).toEqual([])
    expect(r.pedido).toContain(`"${slides}.txt" (texto do PDF "slides.pdf")`)
    expect(r.pedido).not.toContain('--- página 1 ---')
    expect(readFileSync(`${slides}.txt`, 'utf8')).toContain('--- página 2 ---\nSlide 2')
  })

  it('sem arquivos, o pedido fica igual', async () => {
    expect(await anexarParaCodex('Só texto.', { ler: [] })).toEqual({ pedido: 'Só texto.', imagens: [] })
  })

  it('tira o texto de um PDF de verdade', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'anexos-'))
    const pdf = join(pasta, 'real.pdf')
    writeFileSync(pdf, pdfMinimo('Prova 1 de Calculo'))
    expect(await lerPdf(pdf)).toEqual(['Prova 1 de Calculo'])
  })
})

/** Um PDF de uma página com uma linha de texto, montado à mão (com a tabela xref certa). */
function pdfMinimo(texto: string): Buffer {
  const conteudo = `BT /F1 18 Tf 72 720 Td (${texto}) Tj ET`
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  ]
  let pdf = '%PDF-1.4\n'
  const posicoes: number[] = []
  objetos.forEach((o, i) => {
    posicoes.push(pdf.length)
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`
  pdf += posicoes.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(pdf, 'latin1')
}
