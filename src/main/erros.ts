// Registro dos erros do app num arquivo (erros.log, na pasta de dados), para o "Relatar um problema".
// Guarda só os mais novos e passa tudo por `limparSegredos` antes de gravar: token nenhum vai para o arquivo.
import { appendFileSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'

/** Tira do texto o que parece token ou senha (Canvas, cabeçalho Authorization, chave=valor). */
export function limparSegredos(texto: string): string {
  return (
    texto
      // Token do Canvas: "1234~AbCd..." (número, til e uns 60 caracteres).
      .replace(/\b\d{1,8}~[A-Za-z0-9]{20,}\b/g, '[token]')
      .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, '$1 [token]')
      .replace(/\b(access_token|token|senha|password|api[_-]?key|secret)(["']?\s*[:=]\s*["']?)[^\s"'&,;}]{4,}/gi, '$1$2[token]')
      // Chaves de API no formato sk-..., ghp_..., gho_... e parecidas.
      .replace(/\b(sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,})\b/g, '[token]')
  )
}

/** Texto curto do erro: a mensagem e as primeiras linhas da pilha. */
export function descreverErro(erro: unknown): string {
  if (erro instanceof Error) {
    const pilha = (erro.stack ?? '').split('\n').slice(1, 6).join('\n')
    return pilha ? `${erro.name}: ${erro.message}\n${pilha}` : `${erro.name}: ${erro.message}`
  }
  if (typeof erro === 'string') return erro
  try {
    return JSON.stringify(erro)
  } catch {
    return String(erro)
  }
}

const SEPARADOR = '\n---\n'

export class RegistroErros {
  /**
   * @param arquivo onde gravar (nulo: só na memória, como nos testes)
   * @param maximo quantos erros guardar (os mais velhos saem)
   */
  constructor(
    private readonly arquivo: string | null,
    private readonly agora: () => number = Date.now,
    private readonly maximo = 60
  ) {}

  private memoria: string[] = []

  /** Grava um erro. Nunca lança: registrar erro não pode virar outro erro. */
  registrar(origem: string, erro: unknown): void {
    try {
      // Hora local, que é a que a pessoa lembra ("deu erro umas 20h").
      const d = new Date(this.agora())
      const p = (n: number) => String(n).padStart(2, '0')
      const quando = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
      const entrada = limparSegredos(`${quando} [${origem}] ${descreverErro(erro)}`).slice(0, 4000)
      if (!this.arquivo) {
        this.memoria = [...this.memoria, entrada].slice(-this.maximo)
        return
      }
      appendFileSync(this.arquivo, `${entrada}${SEPARADOR}`, 'utf8')
      // Passou de ~200 KB: fica só com os mais novos.
      if (statSync(this.arquivo).size > 200_000) writeFileSync(this.arquivo, this.ultimos(this.maximo).map((e) => `${e}${SEPARADOR}`).join(''), 'utf8')
    } catch {
      // Sem disco ou sem permissão: segue sem registrar.
    }
  }

  /** Os erros mais novos, do mais velho para o mais novo. */
  ultimos(quantos = 15): string[] {
    if (!this.arquivo) return this.memoria.slice(-quantos)
    try {
      if (!existsSync(this.arquivo)) return []
      return readFileSync(this.arquivo, 'utf8')
        .split(SEPARADOR)
        .map((e) => e.trim())
        .filter(Boolean)
        .slice(-quantos)
    } catch {
      return []
    }
  }
}
