import {credentials} from '../packages/contracts'
test('login normalization leaves password unchanged and rejects client roles',()=>{
 const fields={login:' Owner ',password:' a '}
 expect(credentials.parse(fields)).toEqual({login:'owner',password:' a '})
 expect(credentials.safeParse({...fields,admin:true}).success).toBe(false)
})
