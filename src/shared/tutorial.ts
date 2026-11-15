// Configuração guiada de quem instala do zero: boas-vindas, 6 passos feitos nas telas de verdade e o fim.
// O passo atual fica no kv `tutorial` (0 = boas-vindas, 1 a 6 = os passos, 7 = fim, nulo = fechado).
// Cada passo marca sozinho quando a pessoa faz a coisa; o "Próximo" só libera depois disso (ou ela pula).
// Ordem: conectar o Canvas (as matérias e as provas vêm de lá, ninguém cadastra à mão), montar o plano,
// conferir tudo e, depois, bloqueio, lembrete e o Foco.
import type { Estado } from './tipos'

/** Nome que o botão "Adicionar matéria" dá à matéria nova, antes da pessoa trocar. */
export const NOME_MATERIA_NOVA = 'Nova matéria'

export type IdPasso = 'canvas' | 'plano' | 'conferir' | 'bloqueio' | 'lembrete' | 'foco'

export type PassoTutorial = {
  id: IdPasso
  titulo: string
  feito: boolean
  opcional: boolean
  /** Passo que só mostra e explica (não tem o que fazer para liberar o Próximo). */
  soExplica: boolean
  /** Tela onde se faz o passo. */
  tela: 'ajustes' | 'calendario' | 'plano' | 'foco'
  /** `data-tutorial` do que pisca na tela: o botão onde clicar ou a parte a mexer. */
  alvo: string
}

type Base = Pick<Estado, 'materias' | 'tarefas' | 'config' | 'bloqueio' | 'canvas'>

const temMateria = (e: Base) => e.materias.some((m) => !m.arquivada && m.nome.trim() !== '' && m.nome.trim() !== NOME_MATERIA_NOVA)

export function passosTutorial(e: Base): PassoTutorial[] {
  const conectado = e.canvas.conectado
  return [
    {
      // Duas partes: colar o token em Ajustes e, conectado, aplicar no Calendário o que veio (cria as matérias e as provas).
      id: 'canvas',
      titulo: 'Conecte o Canvas',
      feito: conectado && temMateria(e),
      opcional: false,
      soExplica: false,
      tela: conectado ? 'calendario' : 'ajustes',
      alvo: conectado ? 'aplicar-canvas' : 'canvas'
    },
    {
      id: 'plano',
      titulo: 'Monte o plano de estudos',
      feito: e.tarefas.length > 0,
      opcional: false,
      soExplica: false,
      tela: 'plano',
      alvo: 'planejar'
    },
    {
      id: 'conferir',
      titulo: 'Confira tudo',
      feito: true,
      opcional: false,
      soExplica: true,
      tela: 'calendario',
      alvo: 'conferir'
    },
    {
      id: 'bloqueio',
      titulo: 'Instale o bloqueio de sites',
      feito: e.bloqueio.instalado,
      opcional: true,
      soExplica: false,
      tela: 'ajustes',
      alvo: 'instalar-bloqueio'
    },
    {
      id: 'lembrete',
      titulo: 'Escolha a hora do lembrete',
      feito: e.config.lembretes.some((l) => l.ativo),
      opcional: true,
      soExplica: false,
      tela: 'ajustes',
      alvo: 'lembretes'
    },
    {
      // Só mostra como a sessão funciona: começar de verdade ligaria o bloqueio e a trava no meio da configuração.
      id: 'foco',
      titulo: 'É aqui que você estuda',
      feito: true,
      opcional: false,
      soExplica: true,
      tela: 'foco',
      alvo: 'comecar'
    }
  ]
}

/** Passo do fim (a tela "Pronto"), logo depois do último. */
export const TUTORIAL_FIM = 7

/** O passo em andamento (1 a 6), ou nulo nas boas-vindas, no fim e com o tutorial fechado. */
export function passoAtual(e: Base & Pick<Estado, 'tutorial'>): PassoTutorial | null {
  if (e.tutorial === null || e.tutorial < 1 || e.tutorial >= TUTORIAL_FIM) return null
  return passosTutorial(e)[e.tutorial - 1] ?? null
}
