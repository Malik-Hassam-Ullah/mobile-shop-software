import 'reflect-metadata'
import {Module,Controller,Get,Post,Body,Inject,Req,Res,Param,UnauthorizedException,NotFoundException,ForbiddenException,HttpException,Query,ServiceUnavailableException} from '@nestjs/common'
import {NestFactory,APP_GUARD} from '@nestjs/core'
import {ThrottlerGuard,ThrottlerModule,Throttle} from '@nestjs/throttler'
import {SwaggerModule,DocumentBuilder,ApiBody} from '@nestjs/swagger'
import type {Request,Response,NextFunction} from 'express'
import {randomBytes,randomUUID,createHash} from 'node:crypto'
import {z,ZodError} from 'zod'
import {verify,hash} from 'argon2'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import {connect} from '../../../packages/database/db'
import {credentials,Identity} from '../../../packages/contracts'
import type {Prisma} from '@prisma/client'

const digest=(key:string)=>createHash('sha256').update(key).digest('hex')
const throttle={default:{limit:12,ttl:60000}}
const token=()=>randomBytes(32).toString('hex')
const dummy=hash(token())
const accessMs=900000
const refreshMs=8*3600000
const cookie={sameSite:'strict' as const,httpOnly:true,path:'/api/v1'}
function issue(){
 const access=token(),refresh=token()
 return {data:{access:digest(access),refresh:digest(refresh),expires:new Date(Date.now()+accessMs)},send(res:Response){
 res.cookie('sid',access,{...cookie,maxAge:accessMs})
 res.cookie('rid',refresh,{...cookie,path:'/api/v1/auth',maxAge:refreshMs})
 }}
}
function audit(req:Request,action:string,user?:{id:string,orgId:string}){
 return {requestId:req.res!.locals.id as string,action,orgId:user?.orgId,actor:user?.id}
}
@Controller()
class Portal {
 constructor(@Inject('DB') private db:ReturnType<typeof connect>){}
 @Get('health/live') live(){return {ok:true}}
 @Get('health/ready') async ready(){
 try{await this.db.organization.findFirst({select:{id:true}});return {ok:true}}
 catch{throw new ServiceUnavailableException()}
 }
 @Throttle(throttle)
 @Post('auth/login')
 @ApiBody({schema:{type:'object',required:['login','password'],properties:{login:{type:'string'},password:{type:'string',format:'password'}}}})
 async login(@Req() req:Request,@Res({passthrough:true}) res:Response,@Body() body:unknown){
 const {login,password}=credentials.parse(body)
 const user=await this.db.user.findUnique({where:{login}})
 const valid=await verify(user?.passwordHash??await dummy,password)
 if(!valid||!user?.active){
 await this.db.audit.create({data:audit(req,'login.failed',user??undefined)})
 throw new UnauthorizedException()
 }
 const pair=issue()
 await this.db.$transaction([this.db.session.create({data:{userId:user.id,...pair.data,until:new Date(Date.now()+refreshMs)}}),this.db.audit.create({data:audit(req,'login',user)})])
 pair.send(res)
 return {ok:true}
 }
 @Throttle(throttle)
 @Post('auth/refresh') async refresh(@Req() req:Request,@Res({passthrough:true}) res:Response){
 const pair=issue()
 const result=await this.db.session.updateMany({where:{refresh:digest(req.cookies.rid||''),revoked:false,user:{active:true},until:{gt:new Date()}},data:pair.data})
 if(!result.count)throw new UnauthorizedException()
 pair.send(res)
 return {ok:true}
 }
 @Post('auth/logout') async logout(@Req() req:Request,@Res({passthrough:true}) res:Response){
 await this.db.session.updateMany({where:{OR:[{refresh:digest(req.cookies.rid||'')},{access:digest(req.cookies.sid||'')}]},data:{revoked:true}})
 res.clearCookie('sid',cookie);res.clearCookie('rid',{...cookie,path:'/api/v1/auth'})
 return {ok:true}
 }
 private async current(req:Request){
 const session=await this.db.session.findFirst({where:{access:digest(req.cookies.sid||''),revoked:false,expires:{gt:new Date()},until:{gt:new Date()},user:{active:true}},select:{user:{select:{id:true,login:true,orgId:true,role:true}}}})
 if(!session){if(req.cookies.rid)req.res!.setHeader('X-Session-Refresh','1');throw new UnauthorizedException()}
 return session.user
 }
 @Get('auth/me') async me(@Req() req:Request):Promise<Identity>{
 const user=await this.current(req)
 return {login:user.login,role:user.role.name,admin:user.role.grants.includes('admin')}
 }
 private async scope(req:Request):Promise<Prisma.BranchWhereInput>{
 const user=await this.current(req)
 if(!user.role.grants.includes('branches.read'))throw new ForbiddenException()
 return {orgId:user.orgId,...(user.role.grants.includes('branches.all')?{}:{members:{some:{userId:user.id}}})}
 }
 @Get('branches') async branches(@Req() req:Request,@Query() query:unknown){
 const {branchId,q,page,pageSize}=z.strictObject({branchId:z.uuid().optional(),q:z.string().max(60).default(''),page:z.coerce.number().int().min(1).max(10000).default(1),pageSize:z.coerce.number().int().min(1).max(50).default(25)}).parse(query)
 const where:Prisma.BranchWhereInput={...await this.scope(req),id:branchId,OR:[{name:{contains:q,mode:'insensitive'}},{code:{contains:q,mode:'insensitive'}}]}
 const [data,total]=await this.db.$transaction([this.db.branch.findMany({where,orderBy:{code:'asc'},skip:(page-1)*pageSize,take:pageSize,select:{id:true,name:true,code:true,active:true}}),this.db.branch.count({where})])
 return {data,meta:{page,pageSize,total},requestId:req.res!.locals.id}
 }
 @Get('branches/:id') async detail(@Req() req:Request,@Param('id') id:string){
 const branch=await this.db.branch.findFirst({where:{...await this.scope(req),id:z.uuid().parse(id)},select:{id:true,name:true,address:true,code:true,active:true,locations:{select:{code:true}}}})
 if(!branch)throw new NotFoundException()
 return branch
 }
}
export async function createApp(db:ReturnType<typeof connect>){
 if(!['development','test'].includes(process.env.NODE_ENV||'')||!process.env.APP_ORIGIN)throw Error('Only local development and test are supported')
 @Module({imports:[ThrottlerModule.forRoot([{ttl:60000,limit:200}])],controllers:[Portal],providers:[{provide:'DB',useValue:db},{provide:APP_GUARD,useClass:ThrottlerGuard},{provide:'Shutdown',useValue:{onApplicationShutdown:()=>db.$disconnect()}}]})
 class AppModule{}
 const app=await NestFactory.create(AppModule,{logger:['error','warn']})
 app.setGlobalPrefix('api/v1')
 app.use(helmet(),cookieParser(),(req:Request,res:Response,next:NextFunction)=>{
 const id=randomUUID(),start=Date.now()
 res.locals.id=id
 res.set({'Cache-Control':'no-store','X-Request-Id':id})
 res.on('finish',()=>console.info(JSON.stringify({id,status:res.statusCode,route:req.route?.path,ms:Date.now()-start})))
 if(req.method!=='GET'&&(req.headers.origin!==process.env.APP_ORIGIN||req.headers['x-erp']!=='1')){
 res.status(403).json({error:{code:'ORIGIN',message:'Invalid origin'},requestId:id});return
 }
 next()
 })
 app.useGlobalFilters({catch(err:unknown,host){
 const res=host.switchToHttp().getResponse<Response>()
 const status=err instanceof HttpException?err.getStatus():err instanceof ZodError?422:500
 const message:Record<number,string>={401:'Sign in again or check your credentials.',403:'Access denied.',404:'Record unavailable.',422:'Check the submitted fields.',429:'Too many attempts. Try again later.'}
 res.status(status).json({error:{code:'HTTP_'+status,message:message[status]||'Request failed. Please retry.'},requestId:res.locals.id})
 }})
 if(process.env.NODE_ENV==='development')SwaggerModule.setup('api/docs',app,SwaggerModule.createDocument(app,new DocumentBuilder().setTitle('Shop ERP').setVersion('1').build()))
 return app
}

