const demoSeedImagePath = /^\/images\/catalog\/demo-seed\/([^/?#]+)\.webp(?=[?#]|$)/i;

export function transparentDemoCatalogImageSource(src: string): string {
	return src.replace(
		demoSeedImagePath,
		"/images/catalog/demo-seed/transparent/$1.png",
	);
}

export function transparentDemoCatalogImage(image: { src: string; alt: string }) {
	const src = transparentDemoCatalogImageSource(image.src);
	return src === image.src
		? image
		: { ...image, src, alt: image.alt.replace(/\s+shown on a white background\.?$/i, "") };
}
