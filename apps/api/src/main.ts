import {connect} from '../../../packages/database/db'
import {createApp} from './app'
async function start(){
 const app=await createApp(connect())
 app.enableShutdownHooks()
 await app.listen(31583,process.env.API_HOST||'127.0.0.1')
}
void start()

