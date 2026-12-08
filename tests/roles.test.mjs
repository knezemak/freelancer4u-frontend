import { test } from 'node:test';
import assert from 'node:assert/strict';

import { verifiedRoles } from '../src/lib/server/verified-roles.js';

test('roles come from bearer-authenticated backend and match the Auth0 subject', async () => {
	const result = await verifiedRoles(
		'token',
		'user1',
		'http://localhost:8080',
		async (url, options) => {
			assert.equal(url.href, 'http://localhost:8080/api/account');
			assert.equal(options.headers.Authorization, 'Bearer token');
			assert.equal(options.redirect, 'manual');
			return Response.json({ sub: 'user1', user_roles: ['admin-freelancer', 'admin-freelancer', 123] });
		}
	);
	assert.deepEqual(result, { user_roles: ['admin-freelancer'], rolesAvailable: true });
});

test('roles verification fails closed on wrong identity, malformed roles, HTTP error or outage', async () => {
	for (const send of [
		async () => Response.json({ sub: 'other', user_roles: ['admin-freelancer'] }),
		async () => Response.json({ sub: 'user1', user_roles: 'admin-freelancer' }),
		async () => new Response('', { status: 401 }),
		async () => {
			throw new Error('offline');
		}
	]) {
		assert.deepEqual(await verifiedRoles('token', 'user1', 'http://localhost:8080', send), {
			user_roles: [],
			rolesAvailable: false
		});
	}
});
