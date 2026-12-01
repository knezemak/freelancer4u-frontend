import { error, json } from '@sveltejs/kit';
import { API_BASE_URL } from '$app/env/private';

/** @param {import('@sveltejs/kit').RequestEvent} event */
export async function POST({ request, locals, url }) {
	if (!locals.jwt_token) error(401, 'Bitte melde dich für den Chat an.');
	if (request.headers.get('origin') !== url.origin) error(403, 'Ungültiger Anfrageursprung.');
	let input;
	try {
		input = await request.json();
	} catch {
		error(400, 'Ungültige Chat-Anfrage.');
	}
	if (
		!input ||
		typeof input.message !== 'string' ||
		!input.message.trim() ||
		input.message.length > 8000 ||
		typeof input.conversationId !== 'string' ||
		!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.conversationId)
	) {
		error(400, 'Ungültige Nachricht oder Konversations-ID.');
	}
	let response;
	try {
		// Global server fetch avoids forwarding browser cookies or an unrelated Origin to Java.
		response = await fetch(new URL('/api/chat', API_BASE_URL), {
			method: 'POST',
			redirect: 'manual',
			signal: AbortSignal.timeout(85000),
			headers: {
				Authorization: `Bearer ${locals.jwt_token}`,
				'Content-Type': 'application/json',
				Accept: 'application/json'
			},
			body: JSON.stringify({ conversationId: input.conversationId, message: input.message })
		});
	} catch {
		error(502, 'Der Job-Assistent ist vorübergehend nicht erreichbar.');
	}
	if (response.status === 401) error(401, 'Bitte melde dich erneut an.');
	if (response.status === 403) error(403, 'Keine Berechtigung für diese Chat-Aktion.');
	if (!response.ok) error(502, 'Der Job-Assistent konnte keine Antwort erstellen.');
	let result;
	try {
		result = await response.json();
	} catch {
		error(502, 'Ungültige Antwort des Job-Assistenten.');
	}
	if (typeof result?.reply !== 'string') error(502, 'Ungültige Antwort des Job-Assistenten.');
	return json({ reply: result.reply }, { headers: { 'Cache-Control': 'private, no-store' } });
}
