<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { Terminal } from '../types/Terminal';
	import type { CommandPost, CommandProject } from '../commands';
	import { TERMINAL_FOCUS_EVENT } from '../siteActions';

	// Pre-rendered HTML for the opening `whoami` (built and escaped server-side).
	// (A legacy `export let` keeps this component out of runes mode, which its
	// `bind:innerText` on an each-block item relies on.)
	export let whoami: string | undefined = undefined;
	export let projects: CommandProject[] = [];
	export let posts: CommandPost[] = [];

	let activeInput: HTMLDivElement;

	const terminal = new Terminal({ whoami, projects, posts });

	// Only move focus to a new prompt once the visitor has typed into the
	// terminal. Focusing the first prompt on hydrate would steal focus on page
	// load, jump the scroll, and open the keyboard on mobile.
	let interacted = false;

	// Fish-style ghost text: the rest of the line the autosuggester expects.
	$: active = terminal.sessions[terminal.sessions.length - 1];
	$: ghost =
		terminal.suggestion && active ? terminal.suggestion.slice(active.command.length) : '';

	onMount(() => {
		// The command palette's "Open terminal" lands here.
		const onFocusRequest = () => {
			interacted = true;
			focusActiveInput();
		};
		window.addEventListener(TERMINAL_FOCUS_EVENT, onFocusRequest);
		return () => window.removeEventListener(TERMINAL_FOCUS_EVENT, onFocusRequest);
	});

	function callFocus(input: HTMLElement) {
		if (interacted) input.focus();
	}

	function focusActiveInput() {
		if (activeInput) {
			activeInput.focus();
			placeCaretAtEnd(activeInput);
		}
	}

	function placeCaretAtEnd(el: HTMLElement) {
		const range = document.createRange();
		range.selectNodeContents(el);
		range.collapse(false);
		const selection = window.getSelection();
		selection?.removeAllRanges();
		selection?.addRange(range);
	}

	function caretAtEnd(el: HTMLElement): boolean {
		const selection = window.getSelection();
		if (!selection || selection.rangeCount === 0 || !selection.isCollapsed) return false;
		const range = selection.getRangeAt(0).cloneRange();
		range.selectNodeContents(el);
		range.setStart(selection.focusNode!, selection.focusOffset);
		return range.toString().length === 0;
	}

	async function setCommand(text: string) {
		terminal.sessions[terminal.sessions.length - 1].command = text;
		terminal.sessions = terminal.sessions;
		// Writing through bind:innerText resets the caret to the start.
		await tick();
		if (activeInput) placeCaretAtEnd(activeInput);
	}

	function handlePromptKeydown(e: KeyboardEvent) {
		interacted = true;

		const accept =
			ghost && (e.key === 'Tab' || (e.key === 'ArrowRight' && caretAtEnd(activeInput)));
		if (accept) {
			e.preventDefault();
			void setCommand(active.command + ghost);
			return;
		}
		// Keep focus in the terminal even when there's nothing to complete.
		if (e.key === 'Tab' && !e.shiftKey) e.preventDefault();

		const before = active?.command;
		terminal.handlePromptKeydown(e);
		terminal.sessions = terminal.sessions;

		// History recall rewrote the line; put the caret back at its end.
		if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && active?.command !== before) {
			void tick().then(() => activeInput && placeCaretAtEnd(activeInput));
		}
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
					<div class="command-line">
						<div
							class="command"
							contenteditable
							bind:innerText={command}
							onkeydown={handlePromptKeydown}
							role="textbox"
							aria-label="Terminal command"
							aria-autocomplete="inline"
							tabindex="0"
							use:callFocus
							bind:this={activeInput}
						></div>
						<span class="ghost" aria-hidden="true">{ghost}</span>
					</div>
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

	/* The editable sits inline so the ghost suggestion can follow the caret. */
	.command-line {
		min-width: 0;
		word-break: break-all;
	}

	.command-line .command {
		display: inline;
		/* Keeps the empty prompt clickable and the caret visible. */
		padding-right: 1px;
	}

	.ghost {
		color: color-mix(in srgb, var(--color-muted) 55%, transparent);
		pointer-events: none;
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

	.session .output :global(.k.wide) {
		min-width: 15ch;
	}

	.session .output :global(.hl) {
		color: var(--color-l);
		font-weight: 600;
	}

	.session .output :global(a) {
		color: var(--color-c);
		text-decoration-color: color-mix(in srgb, var(--color-c) 45%, transparent);
	}

	.session .output :global(a:hover) {
		color: var(--color-h);
	}
</style>
