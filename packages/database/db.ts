import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
export function connect(url=process.env.DATABASE_URL){
 if(!url)throw Error('DATABASE_URL required')
 return new PrismaClient({adapter:new PrismaPg({connectionString:url,connectionTimeoutMillis:3000})})
}
