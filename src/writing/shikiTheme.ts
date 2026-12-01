import type { ThemeRegistrationRaw } from 'shiki';

/**
 * Code colours for posts, on the site's graphite surfaces (#241). Every token colour
 * is at least 4.5:1 against both the block background and a highlighted line. Coral,
 * the site's accent, is kept for rare tokens (constants, numbers, markup tags), not
 * keywords, so a block isn't mostly accent.
 */
const c = {
	bg: '#181b1e', // --color-i
	fg: '#e8eaed', // --color-l
	comment: '#8d949e',
	punctuation: '#a7adb6',
	keyword: '#d4a8ff',
	string: '#b4d69a',
	func: '#8cc4ff',
	type: '#e5c07b',
	accent: '#ff9a80' // --color-h
};

export const siteCodeTheme: ThemeRegistrationRaw = {
	name: 'cadamsmith',
	type: 'dark',
	colors: { 'editor.background': c.bg, 'editor.foreground': c.fg },
	settings: [
		{ settings: { foreground: c.fg, background: c.bg } },
		{
			scope: ['comment', 'punctuation.definition.comment'],
			settings: { foreground: c.comment, fontStyle: 'italic' }
		},
		{
			scope: ['punctuation', 'meta.brace', 'keyword.operator'],
			settings: { foreground: c.punctuation }
		},
		{
			scope: [
				'keyword',
				'storage',
				'storage.type',
				'storage.modifier',
				'keyword.control',
				'variable.language'
			],
			settings: { foreground: c.keyword }
		},
		{
			scope: ['string', 'string.quoted', 'punctuation.definition.string'],
			settings: { foreground: c.string }
		},
		{
			scope: [
				'entity.name.function',
				'support.function',
				'meta.function-call',
				'entity.name.function.member'
			],
			settings: { foreground: c.func }
		},
		{
			scope: [
				'entity.name.type',
				'entity.name.class',
				'support.class',
				'support.type',
				'entity.other.attribute-name'
			],
			settings: { foreground: c.type }
		},
		{
			scope: [
				'constant',
				'constant.numeric',
				'constant.language',
				'entity.name.tag',
				'keyword.other.razor',
				'keyword.control.razor',
				'meta.directive.razor'
			],
			settings: { foreground: c.accent }
		},
		{ scope: ['markup.inserted'], settings: { foreground: c.string } },
		{ scope: ['markup.deleted'], settings: { foreground: c.accent } }
	]
};
