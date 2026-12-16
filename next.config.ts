import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const isDevelopment = process.env.NODE_ENV === "development";
const allowCloudflareQuickTunnel = process.env.PONYO_ALLOW_CLOUDFLARE_QUICK_TUNNEL === "true";
const useLocalPreviewProxy = process.env.PONYO_LOCAL_PREVIEW === "true";
const devTunnelOrigins = isDevelopment
	? [
			...(process.env.PONYO_DEV_TUNNEL_ORIGIN
				? [new URL(process.env.PONYO_DEV_TUNNEL_ORIGIN).hostname]
				: []),
			...(allowCloudflareQuickTunnel ? ["*.trycloudflare.com"] : []),
		]
	: [];

const nextConfig: NextConfig = {
	devIndicators: false,
	output: "standalone",
	images: {
		qualities: [75, 90],
		localPatterns: [
			{ pathname: "/images/catalog/demo-seed/**", search: "?v=2" },
			{ pathname: "/**", search: "" },
		],
	},
	// Keep the temporary mobile-preview dev cache separate from the local production build.
	...(devTunnelOrigins.length > 0
		? {
				distDir: ".next-mobile-preview",
				allowedDevOrigins: devTunnelOrigins,
			}
		: {}),
	...(allowCloudflareQuickTunnel
		? {
				experimental: {
					serverActions: {
						allowedOrigins: ["*.trycloudflare.com"],
					},
				},
			}
		: {}),
	async redirects() {
		return [
			{ source: "/shop", destination: "/collections/all", permanent: true },
			{
				source: "/collections/all",
				has: [{ type: "query", key: "view", value: "wishlist" }],
				destination: "/wishlist",
				permanent: false,
			},
		];
	},
	async rewrites() {
		// Local-only API proxy for dev and the explicitly opted-in phone production preview.
		// Never enable it in ordinary/deployed production environments.
		const proxyEnabled =
			process.env.PONYO_DEV_API_PROXY === "true" &&
			(isDevelopment || useLocalPreviewProxy);
		if (!proxyEnabled) return [];
		return [
			{
				source: "/ponyo-api/v1/:path*",
				destination: `${process.env.PONYO_DEV_API_PROXY_TARGET ?? "http://127.0.0.1:8000"}/v1/:path*`,
			},
		];
	},
};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
