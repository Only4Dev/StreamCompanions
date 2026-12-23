import {randomBytes} from 'node:crypto'

// Only renew long-running series. If the app disappears the Worker expires the lock.
export function createRosterLease(request){
  const battle=randomBytes(16).toString('hex')
  let timer,closed=false
  const send=async (operation,fields={})=>{
    const response=await request('/api/movesets',{operation,battle,...fields})
    if(!response.ok)throw Error('Roster '+operation+' HTTP '+response.status)
    return response.json()
  }
  async function renew(){
    try{await send('renew')}catch(error){console.warn('Battle renewal:',error.message)}
    if(!closed)timer=setTimeout(renew,90000)
  }
  return {
    async prepare(ids){
      const saved={}
      timer=setTimeout(renew,90000)
      for(let n=0;n<ids.length;n+=48){
        const result=await send('prepare',{part:n/48,teams:ids.slice(n,n+48)})
        if(result.battle!==battle||!result.saved)throw Error('Missing battle snapshot')
        Object.assign(saved,result.saved)
      }
      return saved
    },
    async release(){
      if(closed)return
      closed=true
      clearTimeout(timer)
      try{await send('release')}catch(error){console.warn('Battle unlock deferred until expiry:',error.message)}
    }
  }
}
