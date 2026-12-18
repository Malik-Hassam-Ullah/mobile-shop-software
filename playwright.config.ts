import {defineConfig} from '@playwright/test'
import {existsSync} from 'node:fs'
export default defineConfig({testDir:'tests/e2e',workers:1,use:{baseURL:'http://127.0.0.1:5173',channel:existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')?'msedge':undefined},webServer:{command:'pnpm dev',url:'http://127.0.0.1:5173/api/v1/health/ready',timeout:90000,reuseExistingServer:false}})
