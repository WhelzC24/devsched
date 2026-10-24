// Isolated local TLS SMTP/Edge compatibility test. Uses synthetic mailboxes only.
import assert from 'node:assert/strict'
import { createServer } from 'node:tls'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, cpSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const temporary = mkdtempSync(path.join(tmpdir(), 'devsched-gmail-edge-'))
const name = 'devsched-gmail-edge-qa'
const sockets = new Set()
let server, started = false, received = 0, mode = 'accepted'
const docker = args => execFileSync('docker', args, { encoding: 'utf8', windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }).trim()
try {
  execFileSync(process.platform === 'win32' ? 'C:\\Program Files\\Git\\usr\\bin\\openssl.exe' : 'openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(temporary, 'key.pem'), '-out', path.join(temporary, 'cert.pem'), '-days', '1', '-subj', '/CN=localhost', '-addext', 'basicConstraints=critical,CA:FALSE', '-addext', 'subjectAltName=DNS:localhost,DNS:host.docker.internal' ], { stdio: 'ignore', windowsHide: true })
  server = createServer({ key: readFileSync(path.join(temporary, 'key.pem')), cert: readFileSync(path.join(temporary, 'cert.pem')) }, socket => {
    sockets.add(socket); socket.on('close', () => sockets.delete(socket)); socket.on('error', () => {})
    socket.setEncoding('utf8'); socket.write('220 localhost fixture\r\n')
    let buffer = '', data = false
    socket.on('data', chunk => {
      buffer += chunk
      while (buffer.includes('\r\n')) {
        const at = buffer.indexOf('\r\n'), line = buffer.slice(0, at); buffer = buffer.slice(at + 2)
        if (data) {
          if (line === '.') { data = false; received++; if (mode === 'lost-ack') { socket.destroy(); return } socket.write('250 queued\r\n') }
        } else if (line.startsWith('EHLO')) socket.write('250-localhost\r\n250 AUTH PLAIN\r\n')
        else if (line.startsWith('AUTH')) socket.write('235 authenticated\r\n')
        else if (line === 'DATA') { data = true; socket.write('354 end with dot\r\n') }
        else if (line === 'QUIT') socket.end('221 bye\r\n')
        else socket.write('250 OK\r\n')
      }
    })
  })
  await new Promise(resolve => server.listen(0, '0.0.0.0', resolve))
  const port = server.address().port
  cpSync(path.resolve('supabase/functions/notification-email'),path.join(temporary,'notification-email'),{recursive:true});
  writeFileSync(path.join(temporary, 'index.ts'), `
    import nodemailer from 'npm:nodemailer@10.2.1';
    import { createGmailTransport, gmailSmtpOptions } from './notification-email/gmail.ts';
    import { runtimeWorker } from './notification-email/runtime.ts';
    const options={ user:'sender@example.test', appPassword:'aaaaaaaaaaaaaaaa',siteUrl:'https://devsched.dcsbisu.com',unsubscribeUrl:'https://local.supabase.co/functions/v1/unsubscribe-email-notifications' };
    Deno.serve(async request=>{
      if(new URL(request.url).pathname==='/health') return Response.json({ready:typeof runtimeWorker==='function'});
      const client=nodemailer.createTransport({...gmailSmtpOptions(options.user,options.appPassword),host:'host.docker.internal',port:${port},tls:{ca:${JSON.stringify(readFileSync(path.join(temporary,'cert.pem'),'utf8'))},servername:'localhost',rejectUnauthorized:true}});
      try {
        await client.verify();
        const result=await createGmailTransport({...options,client})({id:'12345678-1234-4234-8234-123456789abc',lease_token:'12345678-1234-4234-8234-123456789abc',attempts:1,payload:{to:'recipient@example.test',title:'Local Edge SMTP QA',message:'Synthetic only',link:'/tasks',created_at:'2026-10-23T00:00:00Z',unsubscribe_token:'12345678-1234-4234-8234-123456789abc'}});
        return Response.json(result);
      } finally {client.close()}
    });`)
  docker(['run', '-d', '--name', name, '-p', '127.0.0.1:55994:9000', '-v', `${temporary}:/qa:ro`, '-v', `${path.resolve('supabase/functions')}:/functions:ro`, 'public.ecr.aws/supabase/edge-runtime:v1.74.2', 'start', '--main-service', '/qa'])
  started = true
  let ready = false
  for (let attempt = 0; attempt < 60; attempt++) {
    try { ready = (await (await fetch('http://127.0.0.1:55994/health', {signal:AbortSignal.timeout(2000)})).json()).ready; if (ready) break } catch {}
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  assert.ok(ready, 'Edge runtime did not start')
  const accepted = await (await fetch('http://127.0.0.1:55994/send', { method: 'POST',signal:AbortSignal.timeout(20000) })).json()
  assert.equal(accepted.result, 'accepted')
  mode = 'lost-ack'
  const unknown = await (await fetch('http://127.0.0.1:55994/send', { method: 'POST',signal:AbortSignal.timeout(20000) })).json()
  assert.equal(unknown.result, 'uncertain')
  assert.equal(received, 2)
  console.log('PASS: Supabase Edge runtime imports Gmail worker and pinned Nodemailer; actual TLS SMTP acceptance and lost acknowledgment are classified correctly.')
} catch (error) {
  if (started) { try { execFileSync('docker',['logs','--tail','50',name],{stdio:'inherit',windowsHide:true}) } catch {} }
  throw error
} finally {
  if (started) { try { docker(['rm', '-f', name]) } catch {} }
  for (const socket of sockets) socket.destroy()
  if (server) await new Promise(resolve => server.close(resolve))
  const resolved = path.resolve(temporary)
  assert.ok(resolved.startsWith(path.resolve(tmpdir()) + path.sep))
  rmSync(resolved, { recursive: true, force: true })
}
