import { escape } from 'jsr:@std/html'
import { STATUS_CODE } from 'jsr:@std/http'

Deno.serve(async (req) => {
	using kv = await Deno.openKv()

	const { method } = req
	const url = new URL(req.url)
	const { pathname } = url

	const [, base, uuid] = pathname.split('/', 3)

	if (base === 'static') {
		if (pathname !== '/static/finglonger.webp') {
			return new Response(null, { status: STATUS_CODE.BadRequest })
		}

		return new Response(
			Uint8Array.fromBase64(
				await Deno.readTextFile('./static/finglonger.webp.b64'),
			),
			{ headers: { 'content-type': 'image/webp' } },
		)
	}

	if (base !== 'f' || !uuid) {
		url.pathname = `/f/${crypto.randomUUID()}`
		return Response.redirect(url, STATUS_CODE.TemporaryRedirect)
	}

	const kvKey = ['finglongers', uuid, 'text']

	if (method === 'POST') {
		const fd = await req.formData()
		const text = String(fd.get('text'))
		if (text) await kv.set(kvKey, text)
		else await kv.delete(kvKey)

		// post-redirect-get pattern
		return Response.redirect(url, STATUS_CODE.SeeOther)
	}

	const entry = await kv.get(kvKey)
	const text = entry.versionstamp == null ? '' : String(entry.value)

	return new Response(
		html({ uuid, text }),
		{
			headers: { 'content-type': 'text/html' },
		},
	)
})

function html({ uuid, text }: {
	uuid: string | null
	text: string
}) {
	const title = `Finglonger :: ${uuid}`

	const caption =
		`Good news, everyone! I've invented a device that allows you to operate equipment from great distances. I call it “the fing-longer”.`

	return `
		<!DOCTYPE html>
			<html lang="en">
			<head>
				<meta charset="utf-8">
				<meta name="viewport" content="width=device-width, initial-scale=1.0">
				<title>${escape(title)}</title>
				<style>
					:root {
						font-family: sans-serif;
						tab-size: 4;
					}
					main {
						max-width: 80ch;
						margin: 0 auto;
					}
					figure {
						margin-inline: 0;
					}
					textarea {
						width: 100%;
						field-sizing: content;
						font-family: sans-serif;
					}
					img {
						max-width: 100%;
					}
				</style>
			</head>
			<body>
				<main>
					<h1>${escape(title)}</h1>
					<form method="POST">
						<textarea name="text">${escape(text)}</textarea>
						<input type="submit">
					</form>
					<hr>
					<div>
						<figure>
							<img src="/static/finglonger.webp" alt="Professor Farnsworth">
							<figcaption><em>${escape(caption)}</em></figcaption>
						</figure>
					</div>
				</main>
			</body>
		</html>
	`
}
