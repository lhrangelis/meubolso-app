// Executar em ambiente de servidor com segredos fora do bundle Expo.
import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
const body={week:'Confira seus gastos dos últimos sete dias',close:'Fechamento de fatura hoje',due:'Fatura vence hoje',bill:'Conta vence amanhã',bank:'Há uma atualização no MeuBolso. Abra o aplicativo para conferir.'}
export async function dispatch(db,send,access){
 const batch_id=randomUUID()
 async function call(done){
 const {data,error}=await db.rpc('financas_dispatch',{batch_id,done})
 if(error)throw Error('Falha ao atualizar lote')
 return data
 }
 const jobs=await call(false)
 if(!jobs.length)return
 const response=await send('https://exp.host/--/api/v2/push/send',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+access},
 body:JSON.stringify(jobs.map(({owner,kind,entry,token})=>({to:token,channelId:'finance',title:'MeuBolso',body:body[kind],data:kind==='bank'?{owner,kind}:{owner,kind,entry}})))})
 if(!response.ok)throw Error('Envio indisponível')
 const {data}=await response.json()
 if(data?.length!==jobs.length)throw Error('Resposta incompleta')
 await call(true)
 if(data.some(t=>t.status!=='ok'))throw Error('Expo recusou um ou mais destinatários')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {SUPABASE_URL,SUPABASE_SECRET_KEY,EXPO_ACCESS_TOKEN}=process.env
 if(!EXPO_ACCESS_TOKEN)throw Error('Token Expo ausente')
 await dispatch(createClient(SUPABASE_URL,SUPABASE_SECRET_KEY,{auth:{persistSession:false}}),fetch,EXPO_ACCESS_TOKEN)
}
