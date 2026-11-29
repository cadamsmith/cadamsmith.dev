import { describe, expect, it } from 'vitest';
import { orderSkillGroups } from './skillGroups';

describe('orderSkillGroups', () => {
	it('dedupes and orders known groups by the resume order', () => {
		expect(
			orderSkillGroups([
				'Tools',
				'Languages',
				'Data & Cloud',
				'Languages',
				'Frameworks & Libraries'
			])
		).toEqual(['Languages', 'Frameworks & Libraries', 'Data & Cloud', 'Tools']);
	});

	it('puts unknown groups last, keeping their first-seen order', () => {
		expect(orderSkillGroups(['Zeta', 'Tools', 'Alpha', 'Languages'])).toEqual([
			'Languages',
			'Tools',
			'Zeta',
			'Alpha'
		]);
	});
});
