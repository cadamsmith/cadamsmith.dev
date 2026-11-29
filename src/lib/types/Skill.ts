export interface Skill {
	name: string;
	/** Inline SVG markup, rendered at build time (see src/lib/icons.ts). */
	iconSvg: string;
	group: string;
	order: number;
	url: string;
}
