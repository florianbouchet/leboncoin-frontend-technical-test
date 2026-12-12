// API des tests E2E : json-server sur une COPIE de db.json, refaite à chaque lancement.
// Les messages et conversations créés pendant les parcours ne touchent jamais le fichier du dépôt.
import { spawn } from 'node:child_process'
import { copyFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PORT = '3105'
const dir = mkdtempSync(join(tmpdir(), 'lbc-e2e-'))
const db = join(dir, 'db.json')
copyFileSync('src/server/db.json', db)

const server = spawn(
  'node_modules/.bin/json-server',
  ['--watch', db, '--routes', 'src/server/routes.json', '--middlewares', 'src/server/middleware/conversations.js', '--host', '127.0.0.1', '--port', PORT, '--quiet'],
  { stdio: 'inherit' },
)
const stop = () => server.kill()
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
server.on('exit', (code) => process.exit(code ?? 0))
