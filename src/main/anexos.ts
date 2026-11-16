// Prepara os arquivos de uma tarefa para o Codex, que não tem a ferramenta Read do Claude Code:
// as fotos vão anexadas (codex exec -i) e o texto dos PDFs vai junto do pedido.
// O texto de cada PDF fica guardado ao lado dele (nome.pdf.txt): as perguntas ao professor leem o mesmo material
// várias vezes, e um livro inteiro leva alguns segundos para abrir.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, extname } from 'node:path'

export type Anexos = {
  /** Arquivos que a IA precisa ler (PDFs e fotos), na ordem em que o pedido cita. */
  ler: string[]
  /** Arquivos que ela só consulta se precisar (o material da aula, nas perguntas ao professor). */
  consultar?: string[]
  /** Do que trata a tarefa: escolhe as páginas de um PDF grande demais para ir inteiro. */
  tema?: string
}

const FOTOS = ['.jpg', '.jpeg', '.png', '.webp', '.gif']
/** Quanto texto de PDF vai junto do pedido, somando todos (uns 45 mil tokens). */
export const LIMITE_TEXTO = 160_000
/** Menos letras que isso por página, em média: o PDF é escaneado (só imagem) e não tem texto para tirar. */
const POUCO_TEXTO = 10

export type LerPdf = (arquivo: string) => Promise<string[]>

/** Texto de cada página do PDF, pelo pdf.js (unpdf). */
export async function lerPdf(arquivo: string): Promise<string[]> {
  const { getDocumentProxy, extractText } = await import('unpdf')
  const pdf = await getDocumentProxy(new Uint8Array(readFileSync(arquivo)))
  try {
    const { text } = await extractText(pdf, { mergePages: false })
    return text.map((p) => p.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').replace(/[ \t]+\n/g, '\n').trim())
  } finally {
    await pdf.loadingTask.destroy()
  }
}

const marca = (n: number) => `--- página ${n} ---`

export function juntarPaginas(paginas: string[]): string {
  return paginas.map((p, i) => `${marca(i + 1)}\n${p}`).join('\n\n')
}

export function separarPaginas(texto: string): string[] {
  return texto
    .split(/^--- página \d+ ---$/m)
    .slice(1)
    .map((p) => p.trim())
}

/** Páginas do PDF, lidas do .txt guardado ao lado quando ele é mais novo que o PDF. */
async function paginasDe(pdf: string, ler: LerPdf): Promise<string[]> {
  const txt = `${pdf}.txt`
  try {
    if (existsSync(txt) && statSync(txt).mtimeMs >= statSync(pdf).mtimeMs) return separarPaginas(readFileSync(txt, 'utf8'))
  } catch {
    // Lê de novo.
  }
  const paginas = await ler(pdf)
  try {
    writeFileSync(txt, juntarPaginas(paginas), 'utf8')
  } catch {
    // Sem cópia em texto: só fica mais lento da próxima vez.
  }
  return paginas
}

const PALAVRAS_VAZIAS = new Set(
  'para pela pelo pelas pelos como com sem sobre entre mais menos muito muita onde quando qual quais que uma umas uns dos das nos nas aos este esta esse essa isso isto aquele aquela ser são está estão tem têm fazer faça cada todo toda todos todas aula prova lista exercicio exercicios capitulo secao parte questao questoes'.split(
    ' '
  )
)

/** Palavras que contam para achar as páginas do tema: sem acento, minúsculas, com 4 letras ou mais. */
export function termos(tema: string): string[] {
  const t = tema
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((p) => p.length >= 4 && !PALAVRAS_VAZIAS.has(p))
  return [...new Set(t)]
}

/**
 * Escolhe as páginas que mais falam do tema até caber no limite, em ordem. Sem tema (ou sem nenhuma página que
 * fale dele), vão as primeiras páginas.
 */
export function escolherPaginas(paginas: string[], tema: string, limite: number): number[] {
  const t = termos(tema)
  const semAcento = paginas.map((p) => p.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase())
  const pontos = semAcento.map((p) => t.reduce((soma, termo) => soma + Math.min(5, p.split(termo).length - 1) + (p.includes(termo) ? 3 : 0), 0))
  const escolhidas: number[] = []
  let usado = 0
  const cabe = (i: number) => usado + paginas[i].length <= limite || escolhidas.length === 0
  if (!pontos.some((p) => p > 0)) {
    // Do começo, sem pular páginas.
    for (let i = 0; i < paginas.length && cabe(i); i++) {
      escolhidas.push(i)
      usado += paginas[i].length
    }
    return escolhidas
  }
  const ordem = paginas.map((_, i) => i).filter((i) => pontos[i] > 0)
  ordem.sort((a, b) => pontos[b] - pontos[a] || a - b)
  for (const i of ordem) {
    if (!cabe(i)) continue
    escolhidas.push(i)
    usado += paginas[i].length
  }
  return escolhidas.sort((a, b) => a - b)
}

/** "1-3, 7, 10-11" (páginas contando de 1). */
export function faixas(indices: number[]): string {
  const partes: string[] = []
  for (let k = 0; k < indices.length; k++) {
    const ini = indices[k]
    while (k + 1 < indices.length && indices[k + 1] === indices[k] + 1) k++
    partes.push(ini === indices[k] ? `${ini + 1}` : `${ini + 1}-${indices[k] + 1}`)
  }
  return partes.join(', ')
}

/**
 * Monta o pedido para o Codex: o pedido original, o texto dos PDFs e a explicação de como ler os arquivos.
 * Devolve as fotos para anexar.
 */
export async function anexarParaCodex(pedido: string, a: Anexos, ler: LerPdf = lerPdf): Promise<{ pedido: string; imagens: string[] }> {
  const ehFoto = (f: string) => FOTOS.includes(extname(f).toLowerCase())
  const ehPdf = (f: string) => extname(f).toLowerCase() === '.pdf'
  const existentes = (l: string[] = []) => l.filter((f, i) => existsSync(f) && l.indexOf(f) === i)
  const ler1 = existentes(a.ler)
  const consultar = existentes(a.consultar).filter((f) => !ler1.includes(f))
  const imagens = ler1.filter(ehFoto)
  const pdfs = ler1.filter(ehPdf)
  if (imagens.length === 0 && pdfs.length === 0 && consultar.length === 0) return { pedido, imagens }

  const lidos = await Promise.all(pdfs.map(async (f) => ({ f, paginas: await paginasDe(f, ler) })))
  const tamanho = (p: string[]) => p.reduce((s, x) => s + x.length, 0)
  // O limite é dividido entre os PDFs; o que um pequeno não usa sobra para os grandes.
  let sobra = LIMITE_TEXTO
  const porTamanho = [...lidos].sort((x, y) => tamanho(x.paginas) - tamanho(y.paginas))
  const limites = new Map<string, number>()
  porTamanho.forEach((l, i) => {
    const parte = Math.floor(sobra / (porTamanho.length - i))
    const usa = Math.min(parte, tamanho(l.paginas))
    limites.set(l.f, Math.max(usa, parte))
    sobra -= usa
  })

  const blocos: string[] = []
  for (const { f, paginas } of lidos) {
    const nome = basename(f)
    if (paginas.join('').replace(/\s+/g, '').length < POUCO_TEXTO * Math.max(1, paginas.length)) {
      blocos.push(
        `=== Arquivo "${nome}" ===`,
        `(Este PDF não tem texto: deve ser escaneado, só com imagens. O app não conseguiu ler. Diga isso em "avisos", se o formato tiver esse campo, e peça para mandar como foto.)`,
        ''
      )
      continue
    }
    const limite = limites.get(f) ?? LIMITE_TEXTO
    const todas = tamanho(paginas) <= limite
    const escolhidas = todas ? paginas.map((_, i) => i) : escolherPaginas(paginas, a.tema ?? '', limite)
    blocos.push(
      `=== Arquivo "${nome}" (${paginas.length} ${paginas.length === 1 ? 'página' : 'páginas'}; texto tirado do PDF pelo app: desenhos, gráficos e algumas fórmulas podem ter se perdido) ===`
    )
    if (!todas)
      blocos.push(
        `(PDF grande: vão só as páginas ${faixas(escolhidas)}, as que mais falam do tema. O texto completo está em "${f}.txt", se precisar de outra parte.)`
      )
    blocos.push(...escolhidas.map((i) => `${marca(i + 1)}\n${paginas[i]}`), '')
  }

  const linhas = [
    pedido,
    '',
    '---',
    'Como ler os arquivos deste pedido: você não tem a ferramenta Read. Onde o pedido mandar ler um arquivo com ela, use isto:'
  ]
  if (imagens.length > 0) linhas.push(`- As fotos vão anexadas a esta mensagem, nesta ordem: ${imagens.map((f) => `"${basename(f)}"`).join(', ')}.`)
  if (pdfs.length > 0) linhas.push('- O texto de cada PDF vem logo abaixo, separado por página.')
  if (consultar.length > 0) {
    const descrever = (f: string) => (ehPdf(f) ? `"${f}.txt" (texto do PDF "${basename(f)}")` : `"${f}"`)
    for (const f of consultar.filter(ehPdf)) await paginasDe(f, ler)
    linhas.push(
      `- O material para consultar, se precisar, está nestes arquivos: ${consultar.filter((f) => !ehFoto(f)).map(descrever).join(', ') || 'nenhum em texto'}. Leia só o trecho necessário, com um comando de leitura.`
    )
  }
  linhas.push('- Não rode outros comandos e não tente abrir os PDFs: o app já tirou o texto deles.')
  if (blocos.length > 0) linhas.push('', ...blocos)
  return { pedido: linhas.join('\n').trimEnd(), imagens }
}
