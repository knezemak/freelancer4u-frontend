<script lang="ts">
	import { tick } from 'svelte';
	import { resolve } from '$app/paths';
	let open = $state(false);
	let messages = $state<{ role: 'user' | 'assistant'; content: string }[]>([]);
	let conversationId: string | undefined;
	let draft = $state('');
	let pending = $state(false);
	let failure = $state('');
	let composer: HTMLInputElement | undefined = $state();
	let launcher: HTMLButtonElement | undefined = $state();
	let transcript: HTMLDivElement | undefined = $state();
	async function toggle() {
		open = !open;
		await tick();
		(open ? composer : launcher)?.focus();
	}
	async function latest() {
		await tick();
		transcript?.scrollTo({ top: transcript.scrollHeight });
	}
	async function send() {
		const content = draft.trim();
		if (!content || content.length > 8000 || pending) return;
		conversationId ??= crypto.randomUUID();
		pending = true;
		failure = '';
		draft = '';
		messages = [...messages, { role: 'user', content }];
		await latest();
		try {
			const response = await fetch(resolve('/api/chat'), {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
				body: JSON.stringify({ conversationId, message: content }),
				signal: AbortSignal.timeout(90000)
			});
			const result = await response.json();
			if (!response.ok)
				throw new Error(result.message || 'Die Nachricht konnte nicht gesendet werden.');
			if (typeof result.reply !== 'string') throw new Error('Ungültige Chat-Antwort.');
			messages = [...messages, { role: 'assistant', content: result.reply }];
		} catch (problem) {
			messages = messages.slice(0, -1);
			draft = content;
			failure = problem instanceof Error ? problem.message : 'Chat vorübergehend nicht verfügbar.';
		} finally {
			pending = false;
			await latest();
		}
	}
</script>

{#if open}
	<section id="job-chat" class="chat" aria-labelledby="job-chat-title">
		<header>
			<strong id="job-chat-title">Job-Assistent</strong>
			<button type="button" aria-label="Chat schliessen" onclick={toggle}>×</button>
		</header>
		<div
			class="transcript"
			role="log"
			aria-live="polite"
			aria-label="Chatverlauf"
			bind:this={transcript}
		>
			{#if messages.length === 0}
				<p>Suche nach offenen Jobs. Als Admin kannst du auch neue Jobs erstellen.</p>
				<button
					type="button"
					onclick={() => {
						draft = 'Welche offenen Java-Jobs gibt es?';
						send();
					}}>Java-Jobs suchen</button
				>
			{/if}
			{#each messages as message, index (index)}
				<div class="bubble" class:outgoing={message.role === 'user'}>
					<strong>{message.role === 'user' ? 'Du' : 'Assistent'}:</strong>
					{message.content}
				</div>
			{/each}
			{#if pending}<p role="status">Antwort wird erstellt …</p>{/if}
		</div>
		<form
			onsubmit={(event) => {
				event.preventDefault();
				send();
			}}
		>
			{#if failure}<p class="failure" role="alert">{failure}</p>{/if}
			<div class="composer">
				<input
					aria-label="Nachricht"
					placeholder="Frage zu Jobs stellen"
					maxlength="8000"
					bind:value={draft}
					bind:this={composer}
					readonly={pending}
				/>
				<button type="submit" disabled={pending || !draft.trim()}>Senden</button>
			</div>
			<small>Nach dem Erstellen die Jobs-Seite neu laden.</small>
		</form>
	</section>
{:else}
	<button
		class="launcher"
		type="button"
		bind:this={launcher}
		aria-controls="job-chat"
		aria-expanded="false"
		onclick={toggle}>Job-Chat öffnen</button
	>
{/if}

<style>
	.launcher,
	.chat {
		position: fixed;
		right: 1rem;
		bottom: 1rem;
		z-index: 100;
		box-shadow: 0 6px 25px #182d5033;
	}
	.chat {
		display: flex;
		flex-direction: column;
		width: min(25rem, calc(100vw - 2rem));
		height: min(32rem, calc(100dvh - 2rem));
		background: white;
		color: #182d50;
		border: 1px solid #cbd5e1;
		border-radius: 0.75rem;
		overflow: hidden;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.75rem 1rem;
		background: #eef3fc;
	}
	header button {
		color: #182d50;
		background: transparent;
		font-size: 1.5rem;
		padding: 0 0.4rem;
	}
	.transcript {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: 1rem;
	}
	.bubble {
		width: fit-content;
		max-width: 95%;
		margin-bottom: 0.75rem;
		padding: 0.65rem 0.8rem;
		border-radius: 0.6rem;
		background: #eef3fc;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.outgoing {
		margin-left: auto;
		background: #2458ce;
		color: white;
	}
	form {
		padding: 0.8rem;
		border-top: 1px solid #d8dfed;
	}
	.composer {
		display: flex;
		gap: 0.4rem;
	}
	input {
		min-width: 0;
		flex: 1;
		border: 1px solid #aab7cc;
		border-radius: 0.3rem;
		padding: 0.55rem;
		font: inherit;
	}
	button {
		background: #2458ce;
		color: white;
		border: 0;
		padding: 0.65rem 0.85rem;
		border-radius: 0.35rem;
		font: inherit;
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.55;
		cursor: wait;
	}
	small {
		display: block;
		margin-top: 0.5rem;
		font-size: 0.75rem;
	}
	.failure {
		color: #b91c1c;
		margin: 0 0 0.6rem;
	}
</style>
