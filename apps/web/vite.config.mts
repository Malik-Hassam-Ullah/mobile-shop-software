import {defineConfig} from 'vite'
import tailwind from '@tailwindcss/vite'
export default defineConfig({plugins:[tailwind()],server:{host:process.env.WEB_HOST||'127.0.0.1',strictPort:true,proxy:{'/api':process.env.API_URL||'http://127.0.0.1:31583'}}})

