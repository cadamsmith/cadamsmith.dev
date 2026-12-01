import type { Option } from './shared/Option';
import { Some } from './shared/Some';
import { None } from './shared/None';
import type { Game } from './terminal/Game';
import { TerminalOutput, TerminalSession } from './terminal/TerminalSession';
import { TwentyFortyEight } from './terminal/TwentyFortyEight';
import {
	type CommandPost,
	SECTIONS,
	escapeHtml,
	slug,
	splitCommand,
	suggestCompletion,
	type CommandProject
} from '../commands';
import * as site from '../siteActions';
import { siteResources } from '../../config/siteResources';

export { TerminalOutput, TerminalSession };

/** Page side effects, injectable so the command logic can be tested without a DOM. */
export interface TerminalActions {
	goToSection(id: string): void;
	goToPage(href: string): void;
	songsHref(): string;
	open(url: string): void;
	copy(text: string): Promise<boolean>;
	music(command: site.MusicCommand): boolean;
	nowPlaying(): site.NowPlaying | null;
	revealMorocco(): void;
}

const browserActions: TerminalActions = {
	goToSection: site.goToSection,
	goToPage: site.goToPage,
	songsHref: site.songsHref,
	open: site.openExternal,
	copy: site.copyText,
	music: site.controlMusic,
	nowPlaying: site.nowPlaying,
	revealMorocco: () => window.dispatchEvent(new CustomEvent('morocco:reveal'))
};

export interface TerminalOptions {
	/**
	 * Text for `whoami`. When given, the terminal opens by running it (instead of
	 * `welcome`) so the first paint shows real information rather than an empty prompt.
	 */
	whoami?: string;
	projects?: CommandProject[];
	/** Published posts, newest first; empty while /writing isn't built (#246). */
	posts?: CommandPost[];
	actions?: TerminalActions;
}

const LINKS: Record<string, string> = {
	resume: siteResources.resumeUrl,
	github: siteResources.githubUrl,
	linkedin: siteResources.linkedInUrl,
	source: siteResources.repositoryUrl,
	email: `mailto:${siteResources.emailAddress}`
};

const PLACES = [...SECTIONS.map((s) => s.id), 'songs', '~'];

/** Commands listed by `help`, in order, with the text shown next to them. */
const HELP: [string, string][] = [
	['whoami', 'the short version'],
	['ls [projects]', 'list sections or projects'],
	['goto <place>', 'jump around the page (or cd)'],
	['cat <project>', 'project details'],
	['open <target>', 'resume, github, a project…'],
	['play / pause', 'the music player'],
	['next / prev', 'change the track'],
	['email', 'copy my email address'],
	['2048', 'a game, for the patient'],
	['clear', 'clear the screen']
];

/** Every command name the autosuggester offers. */
const COMMAND_NAMES = [
	'whoami',
	'help',
	'ls',
	'goto',
	'cd',
	'cat',
	'open',
	'play',
	'pause',
	'next',
	'prev',
	'email',
	'songs',
	'2048',
	'clear',
	'welcome',
	'sudo'
];

function link(href: string, text: string): string {
	const external = href.startsWith('http');
	return `<a href="${escapeHtml(href)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(text)}</a>`;
}

function displayUrl(url: string): string {
	return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
}

export class Terminal {
	history: string[] = [];
	historyIndex = -1;

	sessions: TerminalSession[] = [];
	isUserTyping = false;

	private activeGame: Game | null = null;
	private readonly whoami?: string;
	private readonly projects: CommandProject[];
	private readonly posts: CommandPost[];
	private readonly actions: TerminalActions;

	get currentHistory(): Option<string> {
		if (this.historyIndex < 0) return new None();
		const command = this.history[this.history.length - this.historyIndex - 1];
		return new Some(command);
	}

	constructor(options: TerminalOptions = {}) {
		this.whoami = options.whoami;
		this.projects = options.projects ?? [];
		this.posts = options.posts ?? [];
		this.actions = options.actions ?? browserActions;
		this.init();
	}

	public init() {
		this.prompt();
		this.sessions[0].command = this.whoami ? 'whoami' : 'welcome';
		this.executeCommand();
	}

	public prompt() {
		this.sessions = [...this.sessions, new TerminalSession('$')];
		this.isUserTyping = true;
	}

	/** The line the autosuggester would complete the active prompt to, or ''. */
	get suggestion(): string {
		if (!this.isUserTyping || this.activeGame) return '';
		const active = this.sessions[this.sessions.length - 1];
		return suggestCompletion(active.command, this.history, COMMAND_NAMES, (command) =>
			this.argumentsFor(command)
		);
	}

	private argumentsFor(command: string): string[] {
		switch (command) {
			case 'goto':
			case 'cd':
				return PLACES;
			case 'cat':
				return [
					...this.projects.map((p) => slug(p.name)),
					...this.posts.map((p) => p.slug)
				];
			case 'open':
				return [
					...Object.keys(LINKS),
					'songs',
					...this.projects.map((p) => slug(p.name))
				];
			case 'ls':
				return this.posts.length ? ['projects', 'posts'] : ['projects'];
			case 'sudo':
				return ['hire-me'];
			default:
				return [];
		}
	}

	handlePromptKeydown(e: KeyboardEvent) {
		const activeSession = this.sessions[this.sessions.length - 2];

		if (this.activeGame) {
			if (e.key === 'Enter') {
				e.preventDefault();
				this.isUserTyping = false;
				this.executeCommand();
			} else {
				this.activeGame.handleKeydown(e, activeSession.output);

				if (this.activeGame.isOver) {
					this.activeGame = null;
					this.prompt();
				}
			}
			return;
		}

		switch (e.key) {
			case 'Enter': {
				e.preventDefault();
				this.isUserTyping = false;
				this.executeCommand();
				break;
			}
			case 'ArrowUp': {
				e.preventDefault();
				this.recallPrevHistory();
				break;
			}
			case 'ArrowDown': {
				e.preventDefault();
				this.recallNextHistory();
				break;
			}
			default: {
				this.historyIndex = -1;
				break;
			}
		}
	}

	recallPrevHistory() {
		if (this.historyIndex >= this.history.length - 1) return;
		this.historyIndex++;
		const h = this.currentHistory;
		if (h instanceof Some) {
			this.sessions[this.sessions.length - 1].command = h.value;
		}
	}

	recallNextHistory() {
		if (this.historyIndex < 1) return;
		this.historyIndex--;
		const h = this.currentHistory;
		if (h instanceof Some) {
			this.sessions[this.sessions.length - 1].command = h.value;
		}
	}

	executeCommand() {
		const session = this.sessions[this.sessions.length - 1];
		const command = session.command.trim();

		// Let an active game handle the command first (e.g. "q" to quit)
		if (this.activeGame) {
			const consumed = this.activeGame.handleCommand(command, session.output);
			if (this.activeGame.isOver) {
				this.activeGame = null;
				this.prompt();
			} else if (consumed) {
				this.prompt();
			}
			return;
		}

		// Commands match case-insensitively (history keeps the original casing).
		const { name, args } = splitCommand(command);

		if (name === 'clear') {
			this.clear();
			return;
		}

		if (name === '2048') {
			this.activeGame = new TwentyFortyEight();
			this.activeGame.render(session.output);
		} else if (name) {
			session.output.content = this.run(name, args);
		}

		if (command) this.history = [...this.history, command];
		this.historyIndex = -1;
		this.prompt();
	}

	/** Runs a command and returns its output as HTML. */
	private run(name: string, args: string[]): string {
		const arg = args.join(' ');

		switch (name) {
			case 'whoami':
				if (this.whoami) return this.whoami;
				return 'Adam Smith';
			case 'welcome':
				return `┻━┻ ︵ヽ(\`Д´)ﾉ ︵ ┻━┻
            Welcome to my website!
            Enter \`help\` to see all terminal commands`;
			case 'help':
				return (
					this.help()
						.map(
							([usage, summary]) =>
								`<span class="k wide">${escapeHtml(usage)}</span>${summary}`
						)
						.join('\n') + '\n\nTab completes · ⌘K opens the command palette'
				);
			case 'ls':
				return this.ls(arg);
			case 'goto':
			case 'cd':
				return this.goto(arg);
			case 'cat':
				return this.cat(arg);
			case 'open':
				return this.open(arg);
			case 'songs':
				this.actions.goToPage(this.actions.songsHref());
				return 'tuning in…';
			case 'play':
			case 'pause':
			case 'next':
			case 'prev':
				return this.music(name);
			case 'email':
				void this.actions.copy(siteResources.emailAddress);
				return `copied ${link(LINKS.email, siteResources.emailAddress)} to the clipboard`;
			case 'sudo':
				return this.sudo(arg);
			// Hidden easter egg, deliberately kept out of `help` and the autosuggester:
			// a Moroccan-flag lead-in, then the full-page reveal (MoroccoEasterEgg island).
			case 'yasmine':
				this.actions.revealMorocco();
				return '🇲🇦 🇲🇦 🇲🇦';
			default:
				return `${escapeHtml(name)}: command not found. Try \`help\``;
		}
	}

	/** `help`'s lines; posts are mentioned only when there are some (#246). */
	private help(): [string, string][] {
		if (!this.posts.length) return HELP;
		return HELP.map(([usage, summary]): [string, string] => {
			if (usage === 'ls [projects]')
				return ['ls [projects|posts]', 'list sections, projects or posts'];
			if (usage === 'cat <project>')
				return ['cat <project|post>', 'project or post details'];
			return [usage, summary];
		});
	}

	private findPost(arg: string): CommandPost | undefined {
		const wanted = slug(arg).replace(/\/$/, '');
		return this.posts.find((p) => p.slug === wanted);
	}

	private findProject(arg: string): CommandProject | undefined {
		const wanted = slug(arg);
		return this.projects.find((p) => slug(p.name) === wanted);
	}

	private ls(arg: string): string {
		const target = slug(arg).replace(/\/$/, '');
		if (target === 'projects') {
			return this.projects
				.map((p) => `${p.emoji} ${escapeHtml(slug(p.name))}`)
				.join('\n')
				.concat('\n\n`cat &lt;project&gt;` for details');
		}
		if (target === 'posts' && this.posts.length) {
			return this.posts
				.slice(0, 10)
				.map((p) => `${p.date}  ${escapeHtml(p.slug)}`)
				.join('\n')
				.concat('\n\n`cat &lt;post&gt;` for details');
		}
		if (target) return `ls: ${escapeHtml(arg)}: No such directory`;
		return (
			[...SECTIONS.map((s) => `${s.id}/`), 'songs/'].join('  ') +
			'\n\n`goto &lt;place&gt;` to go there'
		);
	}

	private goto(arg: string): string {
		const target = slug(arg).replace(/\/$/, '');
		if (!target || target === '~' || target === 'home' || target === 'top') {
			this.actions.goToSection('about');
			return '';
		}
		if (target === 'songs') {
			this.actions.goToPage(this.actions.songsHref());
			return '';
		}
		const section = SECTIONS.find((s) => s.id === target);
		if (!section) return `goto: ${escapeHtml(arg)}: No such place. Try \`ls\``;
		this.actions.goToSection(section.id);
		return '';
	}

	private cat(arg: string): string {
		if (!arg) return 'usage: cat &lt;project&gt; (try `ls projects`)';
		const project = this.findProject(arg);
		if (!project) {
			const post = this.findPost(arg);
			if (post) return this.catPost(post);
			const what = this.posts.length ? 'project or post' : 'project';
			return `cat: ${escapeHtml(arg)}: No such ${what}`;
		}

		const lines = [
			`${project.emoji} <span class="hl">${escapeHtml(project.name)}</span>${project.status ? `  [${escapeHtml(project.status)}]` : ''}`,
			escapeHtml(project.description),
			escapeHtml(project.technologies.join(' · '))
		];
		if (project.url) lines.push(`→ ${link(project.url, displayUrl(project.url))}`);
		return lines.join('\n');
	}

	private catPost(post: CommandPost): string {
		const href = `/writing/${post.slug}/`;
		return [
			`<span class="hl">${escapeHtml(post.title)}</span>`,
			post.date,
			escapeHtml(post.description),
			`→ ${link(href, `cadamsmith.dev${href}`)}`
		].join('\n');
	}

	private open(arg: string): string {
		if (!arg) return 'usage: open &lt;resume|github|linkedin|source|songs|project&gt;';
		const target = slug(arg);
		if (target === 'songs') {
			this.actions.goToPage(this.actions.songsHref());
			return 'tuning in…';
		}
		const url = LINKS[target] ?? this.findProject(arg)?.url;
		if (!url) return `open: ${escapeHtml(arg)}: Nothing by that name`;
		this.actions.open(url);
		return `opening ${link(url, url.startsWith('mailto:') ? target : displayUrl(url))}…`;
	}

	private music(name: 'play' | 'pause' | 'next' | 'prev'): string {
		const command: site.MusicCommand = name === 'prev' ? 'previous' : name;
		if (!this.actions.music(command))
			return 'no music player here. The one on the home page is at `goto contact`';
		const track = this.actions.nowPlaying();
		switch (name) {
			case 'play':
				return track ? `▶ ${escapeHtml(track.title)}, ${escapeHtml(track.artist)}` : '▶';
			case 'pause':
				return '❚❚ paused';
			case 'next':
				return '⏭ changing the channel';
			case 'prev':
				return '⏮ back a channel';
		}
	}

	private sudo(arg: string): string {
		if (slug(arg) === 'hire-me') {
			this.actions.open(LINKS.email);
			return `[sudo] password for recruiter: ********
access granted. opening your mail client…`;
		}
		if (!arg) return 'usage: sudo &lt;command&gt;';
		return `${escapeHtml(arg.split(/\s+/)[0])}: permission denied (nice try 🦖)`;
	}

	clear() {
		this.sessions = [];
		this.prompt();
	}
}
