import {execSync} from 'node:child_process'
import {loadEnvFile} from 'node:process'
import {existsSync} from 'node:fs'
if(process.versions.node.split('.')[0]!=='24'||!existsSync('.env'))throw Error('Requires Node 24 and configured .env')
loadEnvFile()
const env=process.env
if(!/^[A-Za-z0-9]{24,}$/.test(env.POSTGRES_PASSWORD||'')||env.DATABASE_URL!=='postgresql://shop:'+env.POSTGRES_PASSWORD+'@127.0.0.1:55484/erp_dev'||env.NODE_ENV!=='development'||env.APP_ORIGIN!=='http://127.0.0.1:5173')throw Error('Configure local Compose environment as in .env.example')
if(execSync('pnpm -v').toString().trim()!=='11.25.0')throw Error('Requires pnpm 11.25.0')
const run=command=>execSync(command,{stdio:'inherit'})
run('docker info --format "{{.ServerVersion}}"')
run('pnpm install --frozen-lockfile')
run('pnpm generate')
run('docker compose up -d --wait db')
run('pnpm db:migrate')
if(process.argv.includes('--demo'))run('pnpm db:seed:demo')
run('pnpm dev')
