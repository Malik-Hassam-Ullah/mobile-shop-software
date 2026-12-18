import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Routes,Route,Navigate,Link,useParams} from 'react-router-dom'
import {QueryClient,QueryClientProvider,useQuery,useMutation} from '@tanstack/react-query'
import {ArrowRight,Smartphone,Store,LogOut,ChevronRight,Search,ArrowLeft,MapPin,Eye,EyeOff} from 'lucide-react'
import {api} from './api'
import type {Identity,BranchInfo} from '../../../packages/contracts'
import './style.css'

const cache=new QueryClient({defaultOptions:{queries:{retry:false}}})
function Brand(){return <div className="brand"><span><Smartphone size={24}/></span> Mobile Retail</div>}
function Login(){
 const [shown,show]=useState(false)
 const signIn=useMutation({mutationFn:(body:FormData)=>api('auth/login',Object.fromEntries(body)),onSuccess:()=>cache.resetQueries()})
 return <main className="login"><aside><Brand/><div className="art" aria-hidden="true">{Array.from({length:10},(_,i)=><i key={i} style={{transform:'rotate('+(i*9-43)+'deg)'}}/> )}</div><div><small>SHOP MANAGEMENT</small><h2>One business.<br/>Ten branches.</h2></div></aside>
 <section><form onSubmit={e=>{e.preventDefault();signIn.mutate(new FormData(e.currentTarget))}}>
 <div className="mobile"><Brand/></div><small>STAFF ACCESS</small><h1>Sign in</h1><p>Use the account assigned to you.</p>
 <label htmlFor="login">Username or email</label><input id="login" autoComplete="username" required name="login"/>
 <label htmlFor="password">Password</label><div className="relative"><input id="password" type={shown?'text':'password'} name="password" autoComplete="current-password" required/><button className="eye" type="button" aria-label={shown?'Hide password':'Show password'} onClick={()=>show(!shown)}>{shown?<EyeOff/>:<Eye/>}</button></div>
 {signIn.error&&<p role="alert">{signIn.error.message}</p>}
 <button className="primary" disabled={signIn.isPending}>{signIn.isPending?'Signing in…':'Sign in'}<ArrowRight size={19}/></button></form></section></main>
}
function Retry({retry}:{retry:()=>unknown}){return <div role="alert">Unable to load this page. <button onClick={()=>retry()}>Try again</button></div>}
function Shops({user}:{user:Identity}){
 const [q,set]=useState('')
 const shops=useQuery({queryKey:['branches',user.login,q],queryFn:()=>api<{data:Pick<BranchInfo,'id'|'code'|'name'|'active'>[],meta:{total:number}}>('branches?q='+encodeURIComponent(q))})
 return <><small>{user.role.toUpperCase()}</small><h1>{user.admin?'All branches':'My branches'}</h1>
 <div className="search"><Search size={18}/><input aria-label="Search branches" placeholder="Search by name or code" value={q} onChange={e=>set(e.target.value)}/></div>
 {shops.isLoading&&'Loading branches…'}{shops.error&&<Retry retry={shops.refetch}/>}
 {shops.data&&<><p>{shops.data.meta.total} {shops.data.meta.total===1?'result':'results'}</p><div className="rows">{shops.data.data.map(s=><Link key={s.id} to={'../branches/'+s.id}><b>{s.code}</b><strong>{s.name}</strong><em>{s.active?'Active':'Archived'}</em><ChevronRight size={18}/></Link>)}</div></>}</>
}
function Shop(){
 const {id}=useParams()
 const shop=useQuery({queryKey:['branch',id],queryFn:()=>api<BranchInfo>('branches/'+id)})
 const s=shop.data
 return <><Link className="back" to="../dashboard"><ArrowLeft size={18}/> Branches</Link>
 {shop.error?<Retry retry={shop.refetch}/>:!s?'Loading branch…':<article><small>{s.code}</small><h1>{s.name}</h1><p className="flex gap-2"><MapPin size={20}/>{s.address}</p><h3>Stock locations</h3>{s.locations.map(l=><p key={l.code}>{l.code}</p>)}</article>}</>
}
function App(){
 const identity=useQuery({queryKey:['me'],queryFn:()=>api<Identity|null>('auth/me'),refetchInterval:60000})
 const user=identity.data
 const exit=useMutation({mutationFn:()=>api('auth/logout',{}),onSuccess:()=>{cache.setQueryData(['me'],null);cache.removeQueries({predicate:query=>query.queryKey[0]!=='me'});window.location.replace('/login')}})
 if(identity.error)return <Retry retry={identity.refetch}/>
 if(identity.isPending)return <p>Checking session…</p>
 if(!user)return <Routes><Route path="/login" element={<Login/>}/><Route path="*" element={<Navigate replace to="/login"/>}/></Routes>
 const base=user.admin?'/admin':'/branch'
 return <><header><Brand/><span>{user.admin?'Admin Portal':'Branch Portal'}</span><button disabled={exit.isPending} onClick={()=>exit.mutate()} aria-label="Sign out">{user.login}<LogOut size={18}/></button></header>
 <main className="workspace">{exit.error&&<p role="alert">Sign out failed. Try again.</p>}<nav><Link to={base+'/dashboard'}><Store size={19}/>Branches</Link></nav>
 <section><Routes><Route path={base}><Route path="dashboard" element={<Shops user={user}/>}/><Route path="branches/:id" element={<Shop/>}/></Route><Route path="*" element={<Navigate replace to={base+'/dashboard'}/>}/></Routes></section></main></>
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><QueryClientProvider client={cache}><BrowserRouter><App/></BrowserRouter></QueryClientProvider></React.StrictMode>)

