import {z} from 'zod'
export const credentials=z.strictObject({login:z.string().trim().min(1).max(128).toLowerCase(),password:z.string().min(1).max(256)})
export type Identity={login:string,role:string,admin:boolean}
export type BranchInfo={id:string,code:string,name:string,address:string,active:boolean,locations:{code:string}[]}
