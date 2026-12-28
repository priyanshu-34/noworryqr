// Stands in for Google and Turnstile on localhost. A link that contains "unsafe" is reported as unsafe.
import { createServer } from 'node:http'

const email = process.env.FAKE_EMAIL ?? 'tester@example.com'

createServer((req, res) => {
  const url = new URL(req.url!, 'http://localhost:8788')
  const json = (body: unknown) => res.setHeader('content-type', 'application/json').end(JSON.stringify(body))

  if (url.pathname === '/auth') {
    const back = new URL(url.searchParams.get('redirect_uri')!)
    if (back.hostname !== 'localhost') return res.writeHead(400).end()
    back.search = new URLSearchParams({ code: 'fake', state: url.searchParams.get('state')! }).toString()
    return res.writeHead(302, { location: back.href }).end()
  }
  if (url.pathname === '/token') {
    const claims = {
      iss: 'https://accounts.google.com', aud: 'local-client', sub: `fake-${email}`, email, exp: Math.floor(Date.now() / 1000) + 3600,
    }
    return json({ id_token: `fake.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.fake` })
  }
  if (url.pathname === '/webrisk') return json(url.searchParams.get('uri')?.includes('unsafe') ? { threat: { threatTypes: ['MALWARE'] } } : {})
  if (url.pathname === '/turnstile') return json({ success: true, hostname: 'localhost' })
  if (url.pathname === '/alert') {
    req.on('data', (data) => console.log('Alert:', String(data)))
    return res.end('ok')
  }
  res.writeHead(404).end()
}).listen(8788, '127.0.0.1', () => console.log('Fake services on http://localhost:8788'))
