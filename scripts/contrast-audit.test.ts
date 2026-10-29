import { createRequire } from 'node:module'
import { expect, it } from 'vitest'
const require = createRequire(import.meta.url)
const { auditData } = require('./contrast-audit.cjs')
const { resolveBrowserExecutable } = require('./contrast-browser.cjs')
const pair = { n: 'sample', fg: 'rgb(0, 0, 0)', bg: 'rgb(255, 255, 255)' }
const passing = () => ({ forestText: Array(14).fill(pair), forestUi: Array(4).fill(pair), controls: Array(18).fill(pair) })
it('checks text, functional boundaries and actual control states',()=>{
 expect(auditData(passing(),'light',()=>{})).toBe(0)
 const data=passing();data.forestText[0]={...pair,fg:pair.bg};data.forestUi[0]={...pair,fg:pair.bg};data.controls[0]={...pair,fg:pair.bg}
 expect(auditData(data,'dark',()=>{})).toBe(3)
})
it('rejects missing theme probes and incomplete control state coverage',()=>{
 expect(()=>auditData({...passing(),forestText:[]},'light',()=>{})).toThrow(/forestText/)
 expect(()=>auditData({...passing(),controls:Array(6).fill(pair)},'light',()=>{})).toThrow(/controls/)
})
it('rejects malformed computed colors',()=>{
 const data=passing();data.controls[0]={...pair,fg:'not a color'}
 expect(()=>auditData(data,'light',()=>{})).toThrow(/color/i)
})
it('keeps explicit paths first and finds Helium independently of the host platform',()=>{
 const localAppData='C:\\Users\\QA\\AppData\\Local'
 const helium='C:\\Users\\QA\\AppData\\Local\\imput\\Helium\\Application\\chrome.exe'
 expect(resolveBrowserExecutable({LOCALAPPDATA:localAppData},(candidate:string)=>candidate===helium)).toBe(helium)
 expect(resolveBrowserExecutable({CHROME_PATH:'custom.exe',LOCALAPPDATA:localAppData},()=>false)).toBe('custom.exe')
 expect(resolveBrowserExecutable({},()=>false)).toBeUndefined()
})
