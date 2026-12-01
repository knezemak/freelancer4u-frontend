import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = (
	await readFile(new URL('../src/routes/api/chat/+server.js', import.meta.url), 'utf8')
)
	.replace(
		"import { error, json } from '@sveltejs/kit';",
		`function error(status,message){throw Object.assign(new Error(message),{status})} function json(value,options){return Response.json(value,options)}`
	)
	.replace(
		"import { API_BASE_URL } from '$app/env/private';",
		"const API_BASE_URL='https://backend.example';"
	);
const { POST } = await import(
	`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);
const id = '00000000-0000-4000-8000-000000000001';
function event(
	body = { conversationId: id, message: 'Find Java jobs' },
	token = 'server-token',
	origin = 'https://frontend.example'
) {
	return {
		url: new URL('https://frontend.example/api/chat'),
		locals: { jwt_token: token },
		request: new Request('https://frontend.example/api/chat', {
			method: 'POST',
			headers: {
				Origin: origin,
				'Content-Type': 'application/json',
				Cookie: 'private-browser-cookie'
			},
			body: JSON.stringify(body)
		})
	};
}

test('chat requires login, a matching origin and bounded valid JSON before any backend call', async () => {
	const original = globalThis.fetch;
	globalThis.fetch = () => {
		throw new Error('must not reach backend');
	};
	try {
		await assert.rejects(
			() => POST(event(undefined, null)),
			(e) => e.status === 401
		);
		await assert.rejects(
			() => POST(event(undefined, 'token', 'https://untrusted.example')),
			(e) => e.status === 403
		);
		for (const body of [
			null,
			{},
			{ conversationId: id, message: '' },
			{ conversationId: id, message: 'x'.repeat(8001) },
			{ conversationId: 'invalid', message: 'hello' }
		]) {
			await assert.rejects(
				() => POST(event(body)),
				(e) => e.status === 400
			);
		}
	} finally {
		globalThis.fetch = original;
	}
});

test('chat forwards only the server bearer and expected fields, and disables shared caching', async () => {
	const original = globalThis.fetch;
	globalThis.fetch = async (url, options) => {
		assert.equal(String(url), 'https://backend.example/api/chat');
		assert.equal(options.headers.Authorization, 'Bearer server-token');
		assert.equal(options.headers.Cookie, undefined);
		assert.equal(options.headers.Origin, undefined);
		assert.equal(options.redirect, 'manual');
		assert.deepEqual(JSON.parse(options.body), { conversationId: id, message: 'Find Java jobs' });
		return Response.json({ reply: 'Found one', privateField: 'must not leak' });
	};
	try {
		const response = await POST(
			event({ conversationId: id, message: 'Find Java jobs', role: 'admin' })
		);
		assert.deepEqual(await response.json(), { reply: 'Found one' });
		assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
	} finally {
		globalThis.fetch = original;
	}
});

test('chat preserves authorization failures and sanitizes provider, redirect and malformed responses', async () => {
	const original = globalThis.fetch;
	try {
		for (const [status, expected] of [
			[401, 401],
			[403, 403],
			[429, 502],
			[500, 502],
			[302, 502]
		]) {
			globalThis.fetch = async () => new Response('secret provider details', { status });
			await assert.rejects(
				() => POST(event()),
				(e) => e.status === expected && !e.message.includes('secret')
			);
		}
		globalThis.fetch = async () => Response.json({ unexpected: true });
		await assert.rejects(
			() => POST(event()),
			(e) => e.status === 502
		);
		globalThis.fetch = async () => {
			throw new Error('secret network details');
		};
		await assert.rejects(
			() => POST(event()),
			(e) => e.status === 502 && !e.message.includes('secret')
		);
	} finally {
		globalThis.fetch = original;
	}
});
