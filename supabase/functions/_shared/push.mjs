const body={test:'Teste de notificações concluído. O MeuBolso conseguiu avisar você.',week:'Confira seus gastos dos últimos sete dias',close:'Fechamento de fatura hoje',due:'Fatura vence hoje',bill:'Conta vence amanhã',bank:'Há uma atualização no MeuBolso. Abra o aplicativo para conferir.'}
function headers(access) {
 return {'Content-Type':'application/json',...(access ? {Authorization:'Bearer '+access} : {})}
}
function outcome(ticket) {
 return ticket.status==='ok' ? 'ok' : ticket.details?.error || 'error'
}
export async function checkReceipts(rpc,send,access) {
 const {data:ids}=await rpc('financas_push_receipts',{op:'pending',payload:[]})
 if(!ids.length)return
 const response=await send('https://exp.host/--/api/v2/push/getReceipts',{
   method:'POST',headers:headers(access),body:JSON.stringify({ids}),
 })
 if(!response.ok)throw Error('Recibos indisponíveis')
 const {data}=await response.json()
 const payload=ids.filter(id=>data?.[id]).map(id=>({id,status:outcome(data[id])}))
 if(payload.length)await rpc('financas_push_receipts',{op:'finish',payload})
}
export async function dispatch(db,send,access,track=false){
 const batch_id=crypto.randomUUID()
 async function call(done){
 const {data,error}=await db.rpc('financas_dispatch',{batch_id,done})
 if(error)throw Error('Falha ao atualizar lote')
 return data
 }
 const jobs=await call(false)
 if(!jobs.length)return
 const response=await send('https://exp.host/--/api/v2/push/send',{method:'POST',headers:headers(access),
 body:JSON.stringify(jobs.map(({owner,kind,entry,token})=>({to:token,sound:'default',channelId:'finance',title:'MeuBolso',body:body[kind],data:kind==='bank'||kind==='test'?{owner,kind}:{owner,kind,entry}})))})
 if(!response.ok)throw Error('Envio indisponível')
 const {data}=await response.json()
 if(!Array.isArray(data)||data.length!==jobs.length)throw Error('Resposta incompleta')
 const retry=data.every(t=>t.status!=='ok' && t.details?.error!=='DeviceNotRegistered')
 if(!retry)await call(true)
 if(track)await db.rpc('financas_push_receipts',{op:'store',payload:data.map((ticket,i)=>({
   id:ticket.id || crypto.randomUUID(),token:jobs[i].token,
   status:ticket.status==='ok' ? null : outcome(ticket),
 }))})
 if(retry)throw Error('Envio rejeitado')
 if(data.some(t=>t.status!=='ok'))throw Error('Expo recusou um ou mais destinatários')
}
