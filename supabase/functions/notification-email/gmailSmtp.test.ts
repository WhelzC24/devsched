import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createServer, type TLSSocket } from 'node:tls'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import nodemailer from 'nodemailer'
import { createGmailTransport, gmailSmtpOptions } from './gmail.ts'
import type { Job } from './worker.ts'

let directory: string
let key: Buffer, cert: Buffer
beforeAll(() => {
  directory = mkdtempSync(path.join(tmpdir(), 'devsched-smtp-'))
  const executable = process.platform === 'win32' ? 'C:\\Program Files\\Git\\usr\\bin\\openssl.exe' : 'openssl'
  execFileSync(executable, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(directory, 'key.pem'), '-out', path.join(directory, 'cert.pem'), '-days', '1', '-subj', '/CN=localhost'], { stdio: 'ignore', windowsHide: true })
  key = readFileSync(path.join(directory, 'key.pem'))
  cert = readFileSync(path.join(directory, 'cert.pem'))
})
afterAll(() => { if (directory) rmSync(directory, { recursive: true, force: true }) })

const id = '12345678-1234-4234-8234-123456789abc'
const job: Job = { id, lease_token: id, attempts: 1, payload: { to: 'recipient@example.test', title: 'Local SMTP QA', message: 'Synthetic message', link: '/tasks', created_at: '2026-10-23T00:00:00Z', unsubscribe_token: id } }

describe('Gmail transport over actual encrypted SMTP', () => {
  it.each(['accepted', 'lost-ack', 'temporary', 'permanent'] as const)('handles %s after DATA without sending real mail', async mode => {
    const sockets = new Set<TLSSocket>()
    let content = '', recipients = 0
    const server = createServer({ key, cert }, socket => {
      sockets.add(socket)
      socket.on('close', () => sockets.delete(socket))
      socket.on('error', () => {})
      socket.setEncoding('utf8')
      socket.write('220 localhost SMTP fixture\r\n')
      let buffer = '', data = false
      socket.on('data', chunk => {
        buffer += chunk
        while (buffer.includes('\r\n')) {
          const at = buffer.indexOf('\r\n'), line = buffer.slice(0, at)
          buffer = buffer.slice(at + 2)
          if (data) {
            if (line === '.') {
              data = false
              if (mode === 'lost-ack') { socket.destroy(); return }
              socket.write(mode === 'accepted' ? '250 2.0.0 queued\r\n' : mode === 'temporary' ? '451 4.3.0 temporary rejection\r\n' : '550 5.1.1 rejected\r\n')
            } else content += `${line}\n`
          } else if (line.startsWith('EHLO')) socket.write('250-localhost\r\n250 AUTH PLAIN\r\n')
          else if (line.startsWith('AUTH PLAIN')) socket.write('235 2.7.0 authenticated\r\n')
          else if (line.startsWith('MAIL FROM:')) socket.write('250 2.1.0 OK\r\n')
          else if (line.startsWith('RCPT TO:')) { recipients++; socket.write('250 2.1.5 OK\r\n') }
          else if (line === 'DATA') { data = true; socket.write('354 End with dot\r\n') }
          else if (line === 'QUIT') socket.end('221 goodbye\r\n')
          else socket.write('250 OK\r\n')
        }
      })
    })
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('SMTP fixture unavailable')
    const config = { user: 'sender@example.test', appPassword: 'a'.repeat(16), siteUrl: 'https://devsched.dcsbisu.com', unsubscribeUrl: 'https://project.supabase.co/functions/v1/unsubscribe-email-notifications' }
    // Self-signed TLS is accepted ONLY for this loopback fixture. Production
    // options always use Gmail and normal certificate validation.
    const client = nodemailer.createTransport({ ...gmailSmtpOptions(config.user, config.appPassword), host: '127.0.0.1', port: address.port, tls: { rejectUnauthorized: false } })
    try {
      await client.verify()
      const result = await createGmailTransport({ ...config, client })(job)
      expect(result.result).toBe(mode === 'accepted' ? 'accepted' : mode === 'temporary' ? 'retry' : mode === 'permanent' ? 'failed' : 'uncertain')
      expect(recipients).toBe(1)
      expect(content).toContain('From: DevSched <sender@example.test>')
      expect(content).toContain('To: recipient@example.test')
      expect(content).toContain('List-Unsubscribe-Post: List-Unsubscribe=One-Click')
      expect(content).toContain('Message-ID: <devsched-12345678-1234-4234-8234-123456789abc@example.test>')
    } finally {
      client.close()
      for (const socket of sockets) socket.destroy()
      await new Promise<void>(resolve => server.close(() => resolve()))
    }
  })
})
