import { describe, expect, it, vi } from 'vitest';
import { Terminal, type TerminalActions } from './Terminal';

const projects = [
	{
		name: 'catan-board-generator',
		emoji: '🎲',
		description: 'Balanced <boards>.',
		technologies: ['TypeScript', 'Svelte'],
		url: 'https://catanboard.app'
	}
];

const posts = [
	{
		slug: 'keep-your-bundle-urls',
		title: 'Keep <your> bundle URLs',
		description: 'Same URLs on both.',
		date: '2026-12-01'
	}
];

function setup(withPosts = false) {
	const actions: TerminalActions = {
		goToSection: vi.fn(),
		goToPage: vi.fn(),
		songsHref: () => '/songs#song-abc',
		open: vi.fn(),
		copy: vi.fn(async () => true),
		music: vi.fn(() => true),
		nowPlaying: () => ({ title: 'Song', artist: 'Band', playing: true }),
		revealMorocco: vi.fn()
	};
	const terminal = new Terminal({
		whoami: 'me',
		projects,
		posts: withPosts ? posts : [],
		actions
	});
	const run = (command: string) => {
		terminal.sessions[terminal.sessions.length - 1].command = command;
		terminal.executeCommand();
		return terminal.sessions[terminal.sessions.length - 2].output.content;
	};
	return { terminal, actions, run };
}

describe('Terminal', () => {
	it('opens with whoami', () => {
		const { terminal } = setup();
		expect(terminal.sessions[0].output.content).toBe('me');
	});

	it('parses arguments and jumps to sections', () => {
		const { run, actions } = setup();
		run('goto Experience');
		expect(actions.goToSection).toHaveBeenCalledWith('experience');
		run('cd projects/');
		expect(actions.goToSection).toHaveBeenCalledWith('projects');
		expect(run('goto nowhere')).toContain('No such place');
	});

	it('navigates to the songs page via the player link', () => {
		const { run, actions } = setup();
		run('cd songs');
		expect(actions.goToPage).toHaveBeenCalledWith('/songs#song-abc');
	});

	it('prints escaped project details', () => {
		const { run } = setup();
		const output = run('cat catan-board-generator');
		expect(output).toContain('Balanced &lt;boards&gt;.');
		expect(output).toContain('href="https://catanboard.app"');
		expect(run('cat nope')).toContain('No such project');
	});

	it('opens links and projects', () => {
		const { run, actions } = setup();
		run('open github');
		expect(actions.open).toHaveBeenCalledWith('https://github.com/cadamsmith');
		run('open catan-board-generator');
		expect(actions.open).toHaveBeenCalledWith('https://catanboard.app');
	});

	it('controls the music player', () => {
		const { run, actions } = setup();
		expect(run('play')).toContain('Song');
		run('prev');
		expect(actions.music).toHaveBeenCalledWith('previous');
	});

	it('suggests completions from commands, arguments and history', () => {
		const { terminal, run } = setup();
		const type = (text: string) => {
			terminal.sessions[terminal.sessions.length - 1].command = text;
			return terminal.suggestion;
		};
		expect(type('got')).toBe('goto');
		expect(type('cat ca')).toBe('cat catan-board-generator');
		run('goto contact');
		expect(type('g')).toBe('goto contact');
	});

	it('escapes unknown commands', () => {
		const { run } = setup();
		expect(run('<b>')).toBe('&lt;b&gt;: command not found. Try `help`');
	});

	describe('posts (#246)', () => {
		it('lists posts and prints escaped post details with a link', () => {
			const { run } = setup(true);
			expect(run('ls posts')).toContain('2026-12-01  keep-your-bundle-urls');
			const output = run('cat keep-your-bundle-urls');
			expect(output).toContain('Keep &lt;your&gt; bundle URLs');
			expect(output).toContain('href="/writing/keep-your-bundle-urls/"');
			expect(run('cat nope')).toContain('No such project or post');
		});

		it('mentions posts in help only when there are some', () => {
			expect(setup(true).run('help')).toContain('ls [projects|posts]');
			const without = setup(false).run('help');
			expect(without).toContain('ls [projects]');
			expect(without).not.toContain('posts');
		});

		it('behaves as before without posts', () => {
			const { run } = setup(false);
			expect(run('ls posts')).toContain('No such directory');
			expect(run('cat keep-your-bundle-urls')).toContain('No such project');
		});
	});
});
