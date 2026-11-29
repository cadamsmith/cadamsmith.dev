<script lang="ts">
	import { onMount } from 'svelte';
	import type { Map as LeafletMap, Marker } from 'leaflet';
	// `?url` keeps Leaflet's CSS out of the page's inlined styles; it's linked on init.
	import leafletCssUrl from 'leaflet/dist/leaflet.css?url';

	type Coordinates = { lat: number; lng: number };

	const { initialCoordinates }: { initialCoordinates: Coordinates } = $props();

	let mapContainer: HTMLDivElement;

	onMount(() => {
		let map: LeafletMap | undefined;
		let marker: Marker | undefined;
		// Latest location picked in the timeline, applied once the map exists.
		let target: Coordinates = initialCoordinates;

		function onLocationChange(e: Event) {
			target = (e as CustomEvent<Coordinates>).detail;
			marker?.setLatLng([target.lat, target.lng]);
			map?.panTo([target.lat, target.lng]);
		}
		window.addEventListener('location-change', onLocationChange);

		function loadCss(href: string): Promise<void> {
			if (document.querySelector(`link[href="${href}"]`)) return Promise.resolve();
			return new Promise((resolve) => {
				const link = document.createElement('link');
				link.rel = 'stylesheet';
				link.href = href;
				link.onload = link.onerror = () => resolve();
				document.head.appendChild(link);
			});
		}

		// Leaflet (JS + CSS) only loads once the map is near the viewport, so it
		// doesn't cost anything on the initial page load.
		async function init() {
			const [{ default: L }] = await Promise.all([
				import('leaflet'),
				loadCss(leafletCssUrl)
			]);
			if (!mapContainer.isConnected) return;

			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			delete (L.Icon.Default.prototype as any)._getIconUrl;
			L.Icon.Default.mergeOptions({
				iconUrl: '/leaflet/marker-icon.png',
				iconRetinaUrl: '/leaflet/marker-icon-2x.png',
				shadowUrl: '/leaflet/marker-shadow.png'
			});

			map = L.map(mapContainer, {
				center: [target.lat, target.lng],
				zoom: 12,
				scrollWheelZoom: false
			});

			L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
				minZoom: 0,
				maxZoom: 20,
				maxNativeZoom: 19,
				attribution: '&copy; OpenStreetMap contributors'
			}).addTo(map);

			marker = L.marker([target.lat, target.lng]).addTo(map);
		}

		const observer = new IntersectionObserver(
			(entries) => {
				if (!entries.some((entry) => entry.isIntersecting)) return;
				observer.disconnect();
				void init();
			},
			{ rootMargin: '200px 0px' }
		);
		observer.observe(mapContainer);

		return () => {
			observer.disconnect();
			window.removeEventListener('location-change', onLocationChange);
			map?.remove();
		};
	});
</script>

<div bind:this={mapContainer} style="width: 100%; height: 100%;"></div>
