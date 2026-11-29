<script lang="ts">
	import { Terminal } from '../types/Terminal';

	// Pre-rendered HTML for the opening `whoami` (built and escaped server-side).
	// (A legacy `export let` keeps this component out of runes mode, which its
	// `bind:innerText` on an each-block item relies on.)
	export let whoami: string | undefined = undefined;

	let activeInput: HTMLDivElement;

	const terminal = new Terminal(whoami);

	// Only move focus to a new prompt once the visitor has typed into the
	// terminal. Focusing the first prompt on hydrate would steal focus on page
	// load, jump the scroll, and open the keyboard on mobile.
	let interacted = false;

	function callFocus(input: HTMLElement) {
		if (interacted) input.focus();
	}

	function focusActiveInput() {
		if (activeInput) {
			activeInput.focus();
		}
	}

	function handlePromptKeydown(e: KeyboardEvent) {
		interacted = true;
		terminal.handlePromptKeydown(e);
		terminal.sessions = terminal.sessions;
	}

	function handleTerminalKeydown(e: KeyboardEvent) {
		// Handle keyboard interaction here, e.g., trigger the same functionality as the click event.
		if (e.key === 'Enter') {
			focusActiveInput();
		}
	}
</script>

<div
	class="terminal"
	onclick={focusActiveInput}
	onkeydown={handleTerminalKeydown}
	tabindex="-1"
	role="presentation"
>
	<div class="terminal-body">
		{#each terminal.sessions as { prompt, command, output }, i (i)}
			<div class="session">
				<div class="prompt">{prompt}</div>

				{#if i === terminal.sessions.length - 1 && terminal.isUserTyping}
					<div
						class="command"
						contenteditable
						bind:innerText={command}
						onkeydown={handlePromptKeydown}
						role="textbox"
						aria-label="Terminal command"
						tabindex="0"
						use:callFocus
						bind:this={activeInput}
					></div>
				{:else}
					<div class="command">{command}</div>
				{/if}

				<!-- eslint-disable-next-line svelte/no-at-html-tags -->
				<pre class="output">{@html output.content}</pre>
			</div>
		{/each}
	</div>
</div>

<style>
	.terminal {
		flex-grow: 1;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		height: 0;
		font-size: 13px;
		font-family: var(--font-mono);
		background-color: var(--color-i);
		border: 1px solid var(--color-border);
		border-radius: 6px;
		cursor: text;
	}

	/* Stacked under the bio on mobile there's no grid row to fill, so give it
	   a compact fixed height instead. */
	@media (max-width: 800px) {
		.terminal {
			flex-grow: 0;
			height: 15rem;
		}
	}

	.terminal-body {
		color: var(--color-l);
		padding: 1rem 1.1rem;
		overflow-x: hidden;
		overflow-y: auto;
		flex-grow: 1;
	}

	.session {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.75em;
		margin-bottom: 0.6em;
	}

	.session .prompt {
		color: var(--color-c);
	}

	.session .command {
		word-break: break-all;
		border: 0px solid transparent;
		outline: 0px solid transparent;
		color: var(--color-l);
		font-weight: 400;
	}

	.session .command:focus {
		border: 0px solid transparent !important;
	}

	.session .output {
		grid-column: 1 / span 2;
		white-space: pre-line;
		line-height: 1.55;
		color: var(--color-muted);
		margin: 0.35em 0 0;
		font-family: inherit;
	}

	.session .output :global(.k) {
		display: inline-block;
		min-width: 7ch;
		color: var(--color-l);
	}
</style>
