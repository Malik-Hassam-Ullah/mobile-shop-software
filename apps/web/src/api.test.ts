import {test,expect,vi} from 'vitest'
import {api} from './api'
test('concurrent reads share one rotation',async()=>{
 let requests=0
 const mock=vi.fn(async(path:string)=>path.endsWith('refresh')?Response.json({ok:true}):Response.json({data:[]},{status:++requests>2?200:401}))
 vi.stubGlobal('fetch',mock)
 try{
 await Promise.all([api('branches'),api('branches')])
 expect(mock.mock.calls.filter(([p])=>p.endsWith('refresh'))).toHaveLength(1)
 }finally{vi.unstubAllGlobals()}
})
