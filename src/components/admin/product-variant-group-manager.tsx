"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiRequestError, ponyoApi, type AdminProductVariantGroupSuggestion } from "@/services/ponyo-api.client";

type VariantOptionDraft = { color: string; size: string };
type Translate = (key: string, fallback: string, values?: Record<string, string | number>) => string;

export function ProductVariantGroupManager({ onGrouped, t }: { onGrouped: () => void; t: Translate }) {
	const [suggestions, setSuggestions] = useState<AdminProductVariantGroupSuggestion[]>([]);
	const [drafts, setDrafts] = useState<Record<string, VariantOptionDraft>>({});
	const [loading, setLoading] = useState(true);
	const [busyGroup, setBusyGroup] = useState("");
	const [message, setMessage] = useState("");
	const [error, setError] = useState("");

	const fetchSuggestions = useCallback(() => ponyoApi.listAdminProductVariantGroupSuggestions(), []);

	const loadSuggestions = useCallback(async () => {
		setLoading(true);
		try {
			setSuggestions(await fetchSuggestions());
			setError("");
		} catch (cause) {
			setError(cause instanceof ApiRequestError ? cause.message : t("variant_group_load_error", "Could not load product grouping suggestions."));
		} finally {
			setLoading(false);
		}
	}, [fetchSuggestions, t]);

	useEffect(() => {
		let cancelled = false;
		void fetchSuggestions()
			.then((nextSuggestions) => {
				if (cancelled) return;
				setSuggestions(nextSuggestions);
				setError("");
			})
			.catch((cause: unknown) => {
				if (cancelled) return;
				setError(cause instanceof ApiRequestError ? cause.message : t("variant_group_load_error", "Could not load product grouping suggestions."));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [fetchSuggestions, t]);

	function draftFor(productId: string, sizeTier: string | null): VariantOptionDraft {
		return drafts[productId] ?? { color: "", size: sizeTier ?? "" };
	}

	async function groupSuggestion(suggestion: AdminProductVariantGroupSuggestion) {
		const groupId = suggestion.products.map((product) => product.id).join(":");
		setBusyGroup(groupId);
		setMessage("");
		setError("");
		try {
			const members = suggestion.products.map((product) => {
				const draft = draftFor(product.id, product.sizeTier);
				const options: Record<string, string> = {};
				if (!product.alreadyGrouped) {
					if (draft.color.trim()) options.Color = draft.color.trim();
					if (draft.size.trim()) options.Size = draft.size.trim();
				}
				return { productId: product.id, options };
			});
			await ponyoApi.groupAdminProductVariants(members);
			setMessage(t("variant_group_success", "{{name}} is now one catalog product with {{count}} variants.", {
				name: suggestion.name,
				count: members.length,
			}));
			await loadSuggestions();
			onGrouped();
		} catch (cause) {
			setError(cause instanceof ApiRequestError ? cause.message : t("variant_group_error", "Could not group these products."));
		} finally {
			setBusyGroup("");
		}
	}

	return <section className="ad-panel ad-variant-group-manager">
		<div className="ad-panel-heading">
			<div><span className="ad-eyebrow">{t("variant_group_eyebrow", "ADMIN CONFIRMATION REQUIRED")}</span><h2>{t("variant_group_title", "Suggested product variants")}</h2><p>{t("variant_group_note", "Suggestions match the same maker and product name. Confirm color or size for each listing before grouping; this never merges products automatically.")}</p></div>
			<button type="button" onClick={() => void loadSuggestions()} disabled={loading}>{t("variant_group_refresh", "Refresh")}</button>
		</div>
		{message && <p role="status" className="ad-variant-group-message">{message}</p>}
		{error && <p role="alert" className="ad-variant-group-error">{error}</p>}
		{loading ? <p>{t("variant_group_checking", "Checking for matching products…")}</p> : suggestions.length ? <div className="ad-variant-group-list">
			{suggestions.map((suggestion) => {
				const groupId = suggestion.products.map((product) => product.id).join(":");
				return <article className="ad-variant-group-card" key={groupId}>
					<div><strong>{suggestion.name}</strong><small>{t("variant_group_maker", "Maker: {{name}}", { name: suggestion.makerName })}</small></div>
					<div className="ad-variant-group-members">
						{suggestion.products.map((product) => {
							const draft = draftFor(product.id, product.sizeTier);
							return <div className="ad-variant-group-member" key={product.id}>
								<span><strong>{product.name}</strong><small>{t("variant_group_sku_status", "SKU {{sku}} · {{status}}", {
									sku: product.sku,
									status: product.published ? t("variant_group_published", "Published") : t("variant_group_unpublished", "Unpublished"),
								})}{product.alreadyGrouped ? ` · ${t("variant_group_existing_family", "Existing family ({{count}} listings)", { count: product.catalogMemberCount })}` : ""}</small></span>
								<label>{t("variant_group_color", "Color")}<input disabled={product.alreadyGrouped} value={draft.color} onChange={(event) => setDrafts((current) => ({
									...current,
									[product.id]: { ...draft, color: event.target.value },
								}))} maxLength={80} placeholder={t("variant_group_color_placeholder", "e.g. Honey")} /></label>
								<label>{t("variant_group_size", "Size")}<input disabled={product.alreadyGrouped} value={draft.size} onChange={(event) => setDrafts((current) => ({
									...current,
									[product.id]: { ...draft, size: event.target.value },
								}))} maxLength={80} placeholder={t("variant_group_size_placeholder", "e.g. Medium")} /></label>
							</div>;
						})}
					</div>
					<button className="ad-row-action" type="button" disabled={busyGroup === groupId || suggestion.products.some((product) => {
						if (product.alreadyGrouped) return false;
						const draft = draftFor(product.id, product.sizeTier);
						return !draft.color.trim() && !draft.size.trim();
					})} onClick={() => void groupSuggestion(suggestion)}>
						{busyGroup === groupId ? t("variant_group_grouping", "Grouping…") : t("variant_group_confirm", "Confirm and group")}
					</button>
				</article>;
			})}
		</div> : <p>{t("variant_group_no_matches", "No ungrouped products currently match by maker and name.")}</p>}
	</section>;
}
