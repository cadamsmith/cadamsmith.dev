// Embed URLs look like https://www.youtube.com/embed/VIDEO_ID?si=...
export function extractVideoId(embedUrl: string): string {
	try {
		return new URL(embedUrl).pathname.split('/').filter(Boolean).pop() ?? '';
	} catch {
		return '';
	}
}

// hqdefault always exists (maxresdefault doesn't); it's 4:3 with letterbox bars,
// which the build crops off.
export function thumbnailUrl(videoId: string): string {
	return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}
