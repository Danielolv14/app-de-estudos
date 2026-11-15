// Publica a versão do package.json como release no GitHub (Danielolv14/app-de-estudos).
// O app instalado dos amigos procura ali a cada 6 horas, baixa sozinho e atualiza ao reiniciar.
// Usa o login do GitHub CLI (gh auth token) só nesta execução: o token não é gravado em lugar nenhum.
// Antes: suba a versão no package.json (ex.: 1.8.1). A release sai com a tag v<versão>.
import { execSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

let token = process.env.GH_TOKEN
if (!token) {
  try {
    token = execSync('gh auth token', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    console.error('Não achei o login do GitHub. Rode "gh auth login" uma vez e tente de novo.')
    process.exit(1)
  }
}

console.log(`Publicando a versão ${version} (tag v${version})...`)
const rodar = (args, env = process.env) => spawnSync('npx', args, { stdio: 'inherit', shell: true, env })
const build = rodar(['electron-vite', 'build'])
if (build.status !== 0) process.exit(build.status ?? 1)
const pub = rodar(['electron-builder', '--win', '--publish', 'always'], { ...process.env, GH_TOKEN: token })
if (pub.status !== 0) process.exit(pub.status ?? 1)
console.log(`Pronto: https://github.com/Danielolv14/app-de-estudos/releases/tag/v${version}`)
