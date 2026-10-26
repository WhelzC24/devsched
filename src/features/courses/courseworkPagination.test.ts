import { expect, it, vi } from 'vitest'
import { loadAllCourseworkRows } from './courseworkPagination'
it('loads every page of a class with more than one thousand submissions', async()=>{
  const rows=Array.from({length:1200},(_,i)=>({id:String(i)}))
  const page=vi.fn(async(start:number,end:number)=>({data:rows.slice(start,end+1),error:null}))
  expect(await loadAllCourseworkRows(page)).toHaveLength(1200)
  expect(page).toHaveBeenCalledTimes(3)
})
it('rejects a later page error instead of showing partial scores as missing work', async()=>{
  let count=0
  await expect(loadAllCourseworkRows(async()=>++count===1?{data:Array.from({length:500},()=>({id:'row'})),error:null}:{data:null,error:{message:'Connection lost'}})).rejects.toThrow('Connection lost')
})
