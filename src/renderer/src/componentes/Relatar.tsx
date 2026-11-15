// "Relatar um problema" e a linha da atualização, em Ajustes > Geral.
// O relatório é montado no processo principal (versão, Windows, situação do app e últimos erros, sem token);
// a pessoa vê tudo antes e escolhe copiar (para colar no WhatsApp) ou salvar num arquivo.
import { useEffect, useState } from 'react'
import type { Estado, EstadoAtualizacao } from '@shared/tipos'
import { Modal } from './Basicos'

export function RelatarProblema({ aoFechar }: { aoFechar: () => void }) {
  const [texto, setTexto] = useState('')
  const [previa, setPrevia] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState('')

  // A prévia acompanha o que a pessoa escreve (um instante depois de parar de digitar).
  useEffect(() => {
    if (previa === null) return
    const id = setTimeout(() => void window.api.montarRelatorio(texto).then(setPrevia), 300)
    return () => clearTimeout(id)
  }, [texto, previa === null])

  async function copiar() {
    await window.api.copiarRelatorio(await window.api.montarRelatorio(texto))
    setMensagem('Copiado. Cole na conversa com quem te passou o app.')
  }
  async function salvar() {
    const r = await window.api.salvarRelatorio(await window.api.montarRelatorio(texto))
    if (r.ok) setMensagem(`${r.mensagem}. Mande o arquivo para quem te passou o app.`)
  }

  return (
    <Modal titulo="Relatar um problema" aoFechar={aoFechar}>
      <div className="form">
        <label>
          O que aconteceu?
          <textarea
            className="campo-area"
            rows={4}
            autoFocus
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value)
              setMensagem('')
            }}
            placeholder="Ex.: Cliquei em Conectar no Canvas, apareceu um erro e o passo não andou. Ou: o Instagram abriu durante a sessão."
          />
        </label>
        <p className="form__dica">
          Junto vão a versão do app, a do Windows, a situação de cada parte (em números) e os últimos erros. Não vai o token do Canvas, nem o nome das
          suas matérias e tarefas.
        </p>
        <button
          type="button"
          className="botao-texto relatorio__ver"
          onClick={() => (previa === null ? void window.api.montarRelatorio(texto).then(setPrevia) : setPrevia(null))}
        >
          {previa === null ? 'Ver o que vai no relatório' : 'Esconder o relatório'}
        </button>
        {previa !== null && <pre className="relatorio__previa">{previa}</pre>}
        {mensagem && (
          <p className="relatorio__ok" role="status">
            {mensagem}
          </p>
        )}
        <div className="form__botoes">
          <button type="button" className="tecla tecla--pequena esquerda" onClick={aoFechar}>
            Fechar
          </button>
          <button type="button" className="tecla tecla--pequena" onClick={() => void salvar()}>
            Salvar em arquivo
          </button>
          <button type="button" className="tecla tecla--pequena tecla--ambar" data-acao="copiar-relatorio" onClick={() => void copiar()}>
            Copiar para mandar
          </button>
        </div>
      </div>
    </Modal>
  )
}

function textoAtualizacao(a: EstadoAtualizacao): string {
  switch (a.situacao) {
    case 'desligada':
      return 'A atualização automática só funciona no app instalado.'
    case 'em-dia':
      return a.ultimaBusca ? 'Você está com a versão mais nova.' : 'O app procura versão nova sozinho, a cada 6 horas.'
    case 'procurando':
      return 'Procurando versão nova...'
    case 'baixando':
      return `Baixando a versão ${a.versao ?? 'nova'}${a.progresso !== null ? ` (${a.progresso}%)` : ''}...`
    case 'pronta':
      return `A versão ${a.versao ?? 'nova'} já foi baixada. Ela entra quando o app reiniciar.`
    case 'erro':
      return a.erro ?? 'Não consegui procurar a atualização.'
  }
}

export function LinhaAtualizacao({ estado }: { estado: Estado }) {
  const a = estado.atualizacao
  const [mensagem, setMensagem] = useState('')
  const ocupada = a.situacao === 'procurando' || a.situacao === 'baixando'
  return (
    <>
      <div className="linha-campo atualizacao">
        <span className="mudo">
          App de Estudos {estado.versao}. {textoAtualizacao(a)}
        </span>
        {a.situacao === 'pronta' ? (
          <button
            className="tecla tecla--pequena tecla--ambar"
            onClick={async () => {
              const r = await window.api.instalarAtualizacao()
              setMensagem(r.ok ? '' : r.mensagem)
            }}
          >
            Reiniciar e atualizar
          </button>
        ) : (
          a.situacao !== 'desligada' && (
            <button
              className="tecla tecla--pequena"
              disabled={ocupada}
              onClick={async () => {
                const r = await window.api.procurarAtualizacao()
                setMensagem(r.ok ? '' : r.mensagem)
              }}
            >
              Procurar agora
            </button>
          )
        )}
      </div>
      {mensagem && <p className="form__dica">{mensagem}</p>}
    </>
  )
}
