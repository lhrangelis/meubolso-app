// Executar em ambiente de servidor com segredos fora do bundle Expo.
import { createClient } from '@supabase/supabase-js'
import { dispatch } from './functions/_shared/push.mjs'
export { dispatch }
import { pathToFileURL } from 'node:url'
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {SUPABASE_URL,SUPABASE_SECRET_KEY,EXPO_ACCESS_TOKEN}=process.env
 if(!EXPO_ACCESS_TOKEN)throw Error('Token Expo ausente')
 await dispatch(createClient(SUPABASE_URL,SUPABASE_SECRET_KEY,{auth:{persistSession:false}}),fetch,EXPO_ACCESS_TOKEN)
}
