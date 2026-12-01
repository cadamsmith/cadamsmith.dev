import type { ShikiTransformer } from 'shiki';
import type { Element } from 'hast';
import {
	transformerMetaHighlight,
	transformerNotationDiff,
	transformerNotationHighlight
} from '@shikijs/transformers';

/** `title="src/lib/foo.ts"` in a code fence's meta string. */
export function titleFromMeta(meta: string | undefined): string | undefined {
	return meta?.match(/(?:^|\s)title="([^"]+)"/)?.[1];
}

/**
 * Wraps each block in a <figure> with an optional filename caption and a copy button.
 * The button is in the HTML from the start; one delegated listener in PostLayout
 * handles clicks, so there's no island and nothing pops in.
 */
function codeFrame(): ShikiTransformer {
	return {
		name: 'cadamsmith:code-frame',
		root(root) {
			const pre = root.children.find(
				(node): node is Element => node.type === 'element' && node.tagName === 'pre'
			);
			if (!pre) return;
			const title = titleFromMeta(this.options.meta?.__raw);
			const children: Element[] = [];
			if (title) {
				children.push({
					type: 'element',
					tagName: 'figcaption',
					properties: { className: ['code-title'] },
					children: [{ type: 'text', value: title }]
				});
			}
			children.push(
				{
					type: 'element',
					tagName: 'button',
					properties: { type: 'button', className: ['code-copy'], dataCopy: '' },
					children: [{ type: 'text', value: 'Copy' }]
				},
				pre
			);
			root.children = [
				{
					type: 'element',
					tagName: 'figure',
					properties: { className: ['code-block'] },
					children
				}
			];
		}
	};
}

/**
 * Line highlights (`{3,5-7}` in the meta, or `// [!code highlight]`), diff lines
 * (`// [!code ++]` / `// [!code --]`) and the frame.
 */
export const codeTransformers: ShikiTransformer[] = [
	transformerMetaHighlight(),
	transformerNotationHighlight(),
	transformerNotationDiff(),
	codeFrame()
];
