import {connect} from './db'
import {hash,argon2id} from 'argon2'
import {randomBytes} from 'node:crypto'
import {writeFileSync,mkdirSync} from 'node:fs'
export async function seed(db:ReturnType<typeof connect>,password:string){
 const passwordHash=await hash(password,{type:argon2id})
 return db.$transaction(async tx=>{
 if(await tx.organization.count())throw Error("Seed requires empty database")
 const org=await tx.organization.create({data:{name:'Demo Mobile Retail'}})
 const orgId=org.id
 const owner=await tx.role.create({data:{orgId,name:'Owner',grants:['admin','branches.read','branches.all']}})
 const manager=await tx.role.create({data:{orgId,name:'Manager',grants:['branches.read']}})
 await tx.user.create({data:{orgId,login:'owner',email:'owner@demo.example',passwordHash,roleId:owner.id}})
 for(let i=1;i<=10;i++){
 const code='B'+String(i).padStart(2,'0')
 const branch=await tx.branch.create({data:{orgId,code,name:'Demo Shop '+i,address:'Fictional Market, Unit '+i}})
 await tx.location.create({data:{orgId,branchId:branch.id,code:'MAIN'}})
 const user=await tx.user.create({data:{orgId,roleId:manager.id,login:code.toLowerCase(),email:code.toLowerCase()+'@demo.example',passwordHash}})
 await tx.assignment.create({data:{orgId,userId:user.id,branchId:branch.id}})
 }
 },{timeout:20000})
}
export async function addDemoEmails(db:ReturnType<typeof connect>){
 const accounts=await db.user.findMany({where:{org:{name:'Demo Mobile Retail'},email:null},select:{id:true,login:true}})
 await db.$transaction(accounts.filter(u=>/^(owner|b0[1-9]|b10)$/.test(u.login)).map(u=>db.user.updateMany({where:{id:u.id,email:null},data:{email:u.login+'@demo.example'}})))
}
async function main(){
 const url=new URL(process.env.DATABASE_URL!)
 if(process.env.NODE_ENV!=='development'||!['localhost','127.0.0.1','db'].includes(url.hostname)||url.pathname!='/erp_dev'||url.search)throw Error('Local erp_dev only')
 const db=connect()
 try{
 if(await db.organization.count()){await addDemoEmails(db);console.info('Existing organization preserved');return}
 const password=randomBytes(20).toString('base64url')
 mkdirSync('.local',{recursive:true})
 writeFileSync('.local/demo.txt','Demo users owner or b01 through b10\nPassword '+password,{flag:'wx',mode:0o600})
 await seed(db,password)
 console.info('Local credentials saved in .local/demo.txt')
 }finally{await db.$disconnect()}
}
if(require.main===module)void main()

