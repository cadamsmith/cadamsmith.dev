// Display order for the skill group tabs (mirrors the resume's group order).
// Unknown groups sort after these, in first-seen order.
export const SKILL_GROUP_ORDER = [
	'Languages',
	'Frameworks & Libraries',
	'Data & Cloud',
	'Tools'
];

export function orderSkillGroups(groups: string[]): string[] {
	const rank = (group: string) => {
		const index = SKILL_GROUP_ORDER.indexOf(group);
		return index === -1 ? SKILL_GROUP_ORDER.length : index;
	};
	return [...new Set(groups)].sort((a, b) => rank(a) - rank(b));
}
