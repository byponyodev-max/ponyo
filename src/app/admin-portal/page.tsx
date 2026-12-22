"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useLocalization } from "@/components/layout/localization-provider";
import { regionName } from "@/lib/localization-options";
import { aggregateReservationsByCountry, filterAndSortDemandProducts, type DemandSortOrder } from "@/lib/admin-reservation-report";
import { ApiNotConfiguredError, ApiRequestError, ponyoApi, type AdminAccount, type AdminAnalytics, type AdminBrand, type AdminCustomer, type AdminDashboard, type AdminEmailInboxStatus, type AdminEmailInboxSummary, type AdminEmailThread, type AdminEmailThreadDetail, type AdminIdentity, type AdminListPage, type AdminNewsletterPage, type AdminOrder, type AdminOrderDetail, type AdminProduct, type AdminReservationPage, type AdminSupplier, type AdminSupplierOfferChange, type AdminWaitlistEntryPage, type AdminWaitlistProduct, type AdminSupplierProductDraftInput, type AdminSupplierProductSubmission, type MakerOnboarding, type ProductCategory } from "@/services/ponyo-api.client";
import { BrandProfileEditor, ProductCategoryEditor, ProductProofEditor, ReservationSettingsEditor } from "@/components/admin/catalog-editors";
import { ProductVariantGroupManager } from "@/components/admin/product-variant-group-manager";
import { PonyoSelect } from "@/components/ui/ponyo-select";
import type { AdminMakerApplication, MakerApplicationStatus } from "@/services/ponyo-api.client";

type AdminSection = "dashboard" | "analytics" | "orders" | "products" | "reservations" | "waitlist" | "newsletter" | "email-inbox" | "maker-applications" | "suppliers" | "brands" | "customers" | "admin-accounts" | "fulfillment";
type EmailStatusFilter = "all" | "unread" | "needs_reply" | "replied" | "pending" | "failed" | "archived";
type AdminTableId = "orders" | "products" | "reservations" | "interests" | "reservation-entries" | "waitlist" | "waitlist-entries" | "newsletter" | "maker-applications" | "suppliers" | "customers" | "admin-accounts" | "fulfillment" | "brands";
type OrderPage = AdminListPage<AdminOrder>;
type ProductPage = AdminListPage<AdminProduct>;
type TablePaging = { page: number; pageSize: number };
type DemandReportFilters = { query: string; country: string; sort: DemandSortOrder };
type AdminAccountEditDraft = Pick<AdminAccount, "id" | "firstName" | "lastName" | "email"> & { password: string };
type AdminGreetingKey = "good_morning" | "good_afternoon" | "good_evening";

const adminTimeZone = "Asia/Tokyo";
const greetingFallbacks: Record<AdminGreetingKey, string> = {
	good_morning: "Good morning, {{name}}",
	good_afternoon: "Good afternoon, {{name}}",
	good_evening: "Good evening, {{name}}",
};

const navigation: Array<{ id: AdminSection; label: string; labelKey: string; icon: string; hint: string; hintKey: string }> = [
	{ id: "dashboard", label: "Dashboard", labelKey: "dashboard", icon: "⌂", hint: "Marketplace overview", hintKey: "dashboard_hint" },
	{ id: "analytics", label: "Analytics", labelKey: "analytics", icon: "◷", hint: "Orders, demand & revenue", hintKey: "analytics_hint" },
	{ id: "orders", label: "Orders", labelKey: "orders", icon: "▤", hint: "Customer orders", hintKey: "orders_hint" },
	{ id: "products", label: "Products", labelKey: "products", icon: "♡", hint: "Catalog & approval", hintKey: "products_hint" },
	{ id: "reservations", label: "Reservations & interests", labelKey: "reservations_interest", icon: "✦", hint: "Reservation targets and unshipped demand", hintKey: "reservations_hint" },
	{ id: "waitlist", label: "Waitlist", labelKey: "waitlist", icon: "✉", hint: "Product availability alerts", hintKey: "waitlist_hint" },
	{ id: "newsletter", label: "Newsletter", labelKey: "newsletter", icon: "✉", hint: "Opted-in newsletter subscribers", hintKey: "newsletter_hint" },
	{ id: "email-inbox", label: "Email inbox", labelKey: "email_inbox", icon: "✉", hint: "Customer messages & replies", hintKey: "email_inbox_hint" },
	{ id: "maker-applications", label: "Maker applications", labelKey: "maker_applications", icon: "✿", hint: "Review maker submissions", hintKey: "maker_applications_hint" },
	{ id: "suppliers", label: "Suppliers", labelKey: "suppliers", icon: "✿", hint: "Stock, offers & supplier purchase orders", hintKey: "suppliers_hint" },
	{ id: "brands", label: "Brands", labelKey: "brands", icon: "✧", hint: "Customer-facing maker identity & story", hintKey: "brands_hint" },
	{ id: "customers", label: "Customers", labelKey: "customers", icon: "♙", hint: "Customer accounts", hintKey: "customers_hint" },
	{ id: "admin-accounts", label: "Admin accounts", labelKey: "admin_accounts", icon: "⚙", hint: "Manage operations access", hintKey: "admin_accounts_hint" },
	{ id: "fulfillment", label: "Fulfillment", labelKey: "fulfillment", icon: "↗", hint: "Supplier routing", hintKey: "fulfillment_hint" },
];

const tableIdBySection: Partial<Record<AdminSection, AdminTableId>> = {
	orders: "orders",
	products: "products",
	reservations: "reservations",
	waitlist: "waitlist",
	newsletter: "newsletter",
	"maker-applications": "maker-applications",
	suppliers: "suppliers",
	brands: "brands",
	customers: "customers",
	"admin-accounts": "admin-accounts",
	fulfillment: "fulfillment",
};

type Translate = (key: string, fallback: string, values?: Record<string, string | number>) => string;

function AdminTablePagination({ page, pageSize, total, onPageChange, onPageSizeChange, t }: {
	page: number;
	pageSize: number;
	total: number;
	onPageChange: (page: number) => void;
	onPageSizeChange: (pageSize: number) => void;
	t: Translate;
}) {
	const from = total ? page * pageSize + 1 : 0;
	const to = Math.min((page + 1) * pageSize, total);
	const lastPage = Math.max(0, Math.ceil(total / pageSize) - 1);
	return <footer className="ad-table-pagination">
		<label htmlFor="admin-table-page-size">{t("admin.ui.table_rows_per_page", "Rows per page")}
			<PonyoSelect
				id="admin-table-page-size"
				value={String(pageSize)}
				onChange={(value) => onPageSizeChange(Number(value))}
				label={t("admin.ui.table_rows_per_page", "Rows per page")}
				compact
				options={[10, 50, 100].map((size) => ({ value: String(size), label: String(size) }))}
			/>
		</label>
		<span>{t("admin.ui.table_page_summary", "Showing {{from}}–{{to}} of {{total}}", { from, to, total })}</span>
		<div>
			<button type="button" onClick={() => onPageChange(Math.max(0, page - 1))} disabled={page === 0}>{t("admin.ui.table_previous", "Previous")}</button>
			<button type="button" onClick={() => onPageChange(Math.min(lastPage, page + 1))} disabled={page >= lastPage}>{t("admin.ui.table_next", "Next")}</button>
		</div>
	</footer>;
}

function AdminTableCollapseButton({ collapsed, onClick, t }: {
	collapsed: boolean;
	onClick: () => void;
	t: Translate;
}) {
	return <button className="ad-table-collapse" type="button" aria-expanded={!collapsed} onClick={onClick}>
		{collapsed ? t("admin.ui.table_expand", "Show table") : t("admin.ui.table_collapse", "Hide table")}
	</button>;
}

function AdminDemandReportFilters({ filters, countries, language, onChange, t }: {
	filters: DemandReportFilters;
	countries: string[];
	language: string;
	onChange: (filters: DemandReportFilters) => void;
	t: Translate;
}) {
	return <div className="ad-demand-filters">
		<label className="ad-search"><span>⌕</span><input value={filters.query} onChange={(event) => onChange({ ...filters, query: event.target.value })} placeholder={t("admin.ui.demand_search", "Search product or SKU")} /></label>
		<label htmlFor="admin-demand-country"><span>{t("admin.ui.demand_country_label", "Country")}</span><PonyoSelect
			id="admin-demand-country"
			value={filters.country}
			onChange={(country) => onChange({ ...filters, country })}
			label={t("admin.ui.demand_country_label", "Country")}
			compact
			searchable={countries.length > 8}
			searchPlaceholder={t("general.search", "Search")}
			options={[
				{ value: "", label: t("admin.ui.demand_country", "All countries") },
				...countries.map((country) => ({ value: country, label: regionName(country, language, country) })),
			]}
		/></label>
		<label htmlFor="admin-demand-sort"><span>{t("admin.ui.demand_sort", "Sort by count")}</span><PonyoSelect
			id="admin-demand-sort"
			value={filters.sort}
			onChange={(sort) => onChange({ ...filters, sort: sort as DemandSortOrder })}
			label={t("admin.ui.demand_sort", "Sort by count")}
			compact
			options={[
				{ value: "most", label: t("admin.ui.demand_sort_most", "Most to least") },
				{ value: "least", label: t("admin.ui.demand_sort_least", "Least to most") },
			]}
		/></label>
	</div>;
}

const emailReplyTemplates = [
	{ id: "thanks-en", label: "Thank you · English", body: "Hello,\n\nThank you for reaching out to Ponyo. We appreciate your message and will be happy to help.\n\nWith care,\nThe Ponyo team" },
	{ id: "thanks-ja", label: "お礼 · 日本語", body: "こんにちは。\n\nPonyoへお問い合わせいただき、ありがとうございます。ご連絡いただけてうれしいです。\n\nPonyoチームより" },
	{ id: "thanks-ko", label: "감사 인사 · 한국어", body: "안녕하세요.\n\nPonyo에 문의해 주셔서 감사합니다. 보내주신 메시지를 확인했으며 기꺼이 도와드리겠습니다.\n\nPonyo 팀 드림" },
	{ id: "checking-en", label: "We are checking · English", body: "Hello,\n\nThank you for your message. We are checking the details and will get back to you as soon as we can.\n\nWith care,\nThe Ponyo team" },
	{ id: "checking-ja", label: "確認中 · 日本語", body: "こんにちは。\n\nお問い合わせいただき、ありがとうございます。内容を確認のうえ、できるだけ早くご連絡いたします。\n\nPonyoチームより" },
	{ id: "checking-ko", label: "확인 중 · 한국어", body: "안녕하세요.\n\n문의해 주셔서 감사합니다. 내용을 확인한 뒤 가능한 한 빠르게 답변드리겠습니다.\n\nPonyo 팀 드림" },
];

function messageFor(error: unknown, t: Translate) {
	if (error instanceof ApiNotConfiguredError) return t("admin.ui.services_unconfigured", "Admin services are not configured for this storefront.");
	if (error instanceof ApiRequestError) return error.message;
	return t("admin.ui.request_failed", "We couldn’t complete that request. Please try again.");
}

function amount(value: number, currency: string, formatPrice: (amount: number, currency: string) => string) {
	return formatPrice(value / (currency === "JPY" || currency === "KRW" || currency === "IDR" ? 1 : 100), currency);
}

function date(value: string) {
	const parsed = new Date(value);
	return Number.isNaN(parsed.getTime()) ? "—" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: adminTimeZone }).format(parsed);
}

function adminGreetingKey(now = new Date()): AdminGreetingKey {
	const hour = Number(new Intl.DateTimeFormat("en-US", {
		hour: "numeric",
		hourCycle: "h23",
		timeZone: adminTimeZone,
	}).format(now));
	return hour < 12 ? "good_morning" : hour < 18 ? "good_afternoon" : "good_evening";
}

function AdminLanguageSelect({ language, setLanguage, label, showLiveStatus = false }: {
	language: string;
	setLanguage: (language: string) => Promise<void>;
	label: string;
	showLiveStatus?: boolean;
}) {
	const { t } = useLocalization();
	return <>
		{showLiveStatus && <span className="ad-live-indicator" role="status"><i aria-hidden="true" />{t("admin.ui.live_updates", "Live updates · every 15 seconds")}</span>}
		<label className="ad-language-control">
			<span id="admin-language-label">{label}</span>
			<PonyoSelect
				id="admin-language"
				value={language}
				onChange={(value) => void setLanguage(value)}
				label={label}
				labelledBy="admin-language-label"
				compact
				options={[
					{ value: "en", label: "English", icon: "EN" },
					{ value: "ja", label: "日本語", icon: "JP" },
					{ value: "ko", label: "한국어", icon: "KR" },
				]}
			/>
		</label>
	</>;
}

function periodLabel(value: string) {
	const parsed = new Date(`${value.slice(0, 10)}T00:00:00Z`);
	return Number.isNaN(parsed.getTime())
		? value
		: new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: adminTimeZone }).format(parsed);
}

function AnalyticsTrendChart({ series, labels }: {
	series: AdminAnalytics["series"];
	labels: Record<"orders" | "reservations" | "interests" | "newCustomers", string>;
}) {
	const metrics = ["orders", "reservations", "interests", "newCustomers"] as const;
	const maximum = Math.max(1, ...series.flatMap((row) => metrics.map((metric) => row[metric])));
	const x = (index: number) => series.length <= 1 ? 310 : 42 + (index * 516) / (series.length - 1);
	const y = (value: number) => 158 - (value / maximum) * 126;
	const colors = { orders: "#d37c5a", reservations: "#7c9b83", interests: "#9684b8", newCustomers: "#6b9db2" };
	return <div className="ad-analytics-chart">
		{series.length ? <svg viewBox="0 0 600 205" role="img" aria-label={labels.orders}>
			<title>{labels.orders}</title>
			{[32, 95, 158].map((lineY) => <line key={lineY} x1="42" x2="558" y1={lineY} y2={lineY} className="ad-chart-gridline" />)}
			{metrics.map((metric) => <polyline
				key={metric}
				points={series.map((row, index) => `${x(index)},${y(row[metric])}`).join(" ")}
				fill="none"
				stroke={colors[metric]}
				strokeWidth="3"
				strokeLinejoin="round"
				strokeLinecap="round"
			/>)}
			<text x="42" y="190" className="ad-chart-axis-label">{periodLabel(series[0].period)}</text>
			{series.length > 1 && <text x="558" y="190" textAnchor="end" className="ad-chart-axis-label">{periodLabel(series[series.length - 1].period)}</text>}
		</svg> : <div className="ad-empty">No activity in this date range.</div>}
		<div className="ad-chart-legend">{metrics.map((metric) => <span key={metric}><i style={{ backgroundColor: colors[metric] }} />{labels[metric]}</span>)}</div>
	</div>;
}

function RevenueChart({ currency, data, formatPrice }: {
	currency: string;
	data: AdminAnalytics["revenueSeries"];
	formatPrice: (amount: number, currency: string) => string;
}) {
	const maximum = Math.max(1, ...data.map((row) => Math.abs(row.netAmount)));
	const step = 516 / Math.max(data.length, 1);
	return <div className="ad-analytics-chart">
		<svg viewBox="0 0 600 210" role="img" aria-label={`Net revenue in ${currency}`}>
			<title>Net revenue in {currency}</title>
			{[24, 92, 160].map((lineY) => <line key={lineY} x1="42" x2="558" y1={lineY} y2={lineY} className="ad-chart-gridline" />)}
			<line x1="42" x2="558" y1="92" y2="92" className="ad-chart-zero-line" />
			{data.map((row, index) => {
				const height = Math.abs(row.netAmount) / maximum * 65;
				const x = 42 + index * step + step * .2;
				const y = row.netAmount < 0 ? 92 : 92 - height;
				return <g key={row.period}>
					<rect x={x} y={y} width={Math.max(3, step * .6)} height={Math.max(1, height)} rx="3" className={row.netAmount < 0 ? "ad-chart-bar ad-chart-bar--negative" : "ad-chart-bar"} />
					<title>{periodLabel(row.period)} · net {amount(row.netAmount, currency, formatPrice)} · captured {amount(row.capturedAmount, currency, formatPrice)} · refunded {amount(row.refundedAmount, currency, formatPrice)}</title>
				</g>;
			})}
			{data.length > 0 && <text x="42" y="194" className="ad-chart-axis-label">{periodLabel(data[0].period)}</text>}
			{data.length > 1 && <text x="558" y="194" textAnchor="end" className="ad-chart-axis-label">{periodLabel(data[data.length - 1].period)}</text>}
		</svg>
		<div className="ad-chart-legend"><span><i className="ad-chart-bar-key" />Net captured</span><span>{data.length} periods</span></div>
	</div>;
}

function CountryRevenueChart({ countrySales, currency, formatPrice }: {
	countrySales: AdminAnalytics["countrySales"];
	currency: string;
	formatPrice: (amount: number, currency: string) => string;
}) {
	const rows = countrySales.map((country) => ({
		...country,
		revenue: country.revenueByCurrency.find((row) => row.currency === currency),
	}));
	const maximum = Math.max(1, ...rows.map((row) => Math.abs(row.revenue?.netAmount ?? 0)));
	const step = 516 / Math.max(rows.length, 1);
	return rows.length ? <div className="ad-analytics-chart">
		<svg viewBox="0 0 600 220" role="img" aria-label={`Revenue by shipping country in ${currency}`}>
			<title>Revenue by shipping country in {currency}</title>
			{[25, 92, 159].map((lineY) => <line key={lineY} x1="42" x2="558" y1={lineY} y2={lineY} className="ad-chart-gridline" />)}
			<line x1="42" x2="558" y1="159" y2="159" className="ad-chart-zero-line" />
			{rows.map((row, index) => {
				const value = row.revenue?.netAmount ?? 0;
				const height = Math.abs(value) / maximum * 122;
				const x = 42 + index * step + step * .2;
				const y = value < 0 ? 159 : 159 - height;
				return <g key={row.country}>
					<title>{row.country} · {row.orders} orders · net {amount(value, currency, formatPrice)} · captured {amount(row.revenue?.capturedAmount ?? 0, currency, formatPrice)} · refunded {amount(row.revenue?.refundedAmount ?? 0, currency, formatPrice)}</title>
					<rect x={x} y={y} width={Math.max(3, step * .6)} height={Math.max(1, height)} rx="3" className={value < 0 ? "ad-chart-bar ad-chart-bar--negative" : "ad-chart-bar"} />
					<text x={x + Math.max(3, step * .3)} y="186" textAnchor="middle" className="ad-chart-axis-label">{row.country}</text>
				</g>;
			})}
		</svg>
	</div> : <div className="ad-empty">No country sales in this date range.</div>;
}

function revenueChartRows(
	analytics: AdminAnalytics,
	series: AdminAnalytics["series"],
	currency: string,
) {
	const byPeriod = new Map(analytics.revenueSeries
		.filter((row) => row.currency === currency)
		.map((row) => [row.period.slice(0, 10), row]));
	return series.map((row) => byPeriod.get(row.period.slice(0, 10)) ?? {
		period: row.period,
		currency,
		capturedAmount: 0,
		refundedAmount: 0,
		netAmount: 0,
	});
}

function SupplierProductDraftEditor({ submission, categories, busy, onSaved, onPublish }: {
	submission: AdminSupplierProductSubmission;
	categories: ProductCategory[];
	busy: boolean;
	onSaved: () => Promise<void>;
	onPublish: () => Promise<void>;
}) {
	const { formatPrice } = useLocalization();
	const [draft, setDraft] = useState<AdminSupplierProductDraftInput>(() => ({
		name: submission.name,
		description: submission.description,
		categoryId: submission.categoryId,
		materials: submission.materials,
		currency: submission.currency as AdminSupplierProductDraftInput["currency"],
		costAmount: submission.costAmount,
		retailPriceAmount: submission.retailPriceAmount,
		productionCapacity: submission.productionCapacity,
		minimumOrderQuantity: submission.minimumOrderQuantity,
		leadTimeDays: submission.leadTimeDays,
		productType: submission.productType,
		sizeTier: submission.sizeTier as AdminSupplierProductDraftInput["sizeTier"],
		dimensions: submission.dimensions,
		imageAlt: submission.imageAlt || submission.name,
		weightGrams: submission.weightGrams,
		editionCount: submission.editionCount,
		estimatedDeliveryDate: submission.estimatedDeliveryDate,
		onlyAtPonyo: submission.onlyAtPonyo,
		shippingCountries: submission.shippingCountries,
		galleryImageIndexes: submission.selectedGalleryImageIndexes,
	}));
	const [heroUrl, setHeroUrl] = useState(submission.cardImageUrl ?? submission.images[0] ?? "");
	const [saving, setSaving] = useState(false);
	const [uploading, setUploading] = useState(false);
	const [editorError, setEditorError] = useState("");
	const [editorNotice, setEditorNotice] = useState("");
	const availableCategories = categories.filter((category) =>
		!categories.some((candidate) => candidate.parentId === category.id),
	);
	const galleryUrls = draft.galleryImageIndexes
		.map((index) => submission.images[index])
		.filter((url): url is string => Boolean(url && url !== heroUrl));
	const previewImageUrl = heroUrl || "/images/ponyo-plushies.png";
	const previewImages = [previewImageUrl, ...galleryUrls];

	function updateDraft<K extends keyof AdminSupplierProductDraftInput>(
		field: K,
		value: AdminSupplierProductDraftInput[K],
	) {
		setDraft((current) => ({ ...current, [field]: value }));
		setEditorError("");
		setEditorNotice("");
	}

	function moveGalleryImage(imageIndex: number, direction: -1 | 1) {
		const currentPosition = draft.galleryImageIndexes.indexOf(imageIndex);
		const targetPosition = currentPosition + direction;
		if (currentPosition < 0 || targetPosition < 0 || targetPosition >= draft.galleryImageIndexes.length) return;
		const reordered = [...draft.galleryImageIndexes];
		[reordered[currentPosition], reordered[targetPosition]] = [reordered[targetPosition], reordered[currentPosition]];
		updateDraft("galleryImageIndexes", reordered);
	}

	async function saveDraft(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setSaving(true);
		setEditorError("");
		setEditorNotice("");
		try {
			await ponyoApi.updateAdminSupplierProductDraft(submission.id, draft);
			setEditorNotice("Draft saved. It is still hidden from the storefront.");
			await onSaved();
		} catch (error) {
			setEditorError(error instanceof Error ? error.message : "The product draft could not be saved.");
		} finally {
			setSaving(false);
		}
	}

	async function saveAndPublish() {
		setSaving(true);
		setEditorError("");
		setEditorNotice("");
		try {
			await ponyoApi.updateAdminSupplierProductDraft(submission.id, draft);
			await onSaved();
			await onPublish();
		} catch (error) {
			setEditorError(error instanceof Error ? error.message : "The product draft could not be published.");
		} finally {
			setSaving(false);
		}
	}

	async function uploadCutout(file: File | undefined) {
		if (!file) return;
		setEditorError("");
		setEditorNotice("");
		if (file.type !== "image/png") {
			setEditorError("Choose a transparent PNG file.");
			return;
		}
		if (!submission.productId) return;
		setUploading(true);
		try {
			const result = await ponyoApi.uploadAdminSupplierProductCardImage(submission.productId, file);
			setHeroUrl(result.imageUrl);
			setEditorNotice("Transparent hero image uploaded and added as the first detail photo.");
			await onSaved();
		} catch (error) {
			setEditorError(error instanceof Error ? error.message : "The primary image could not be uploaded.");
		} finally {
			setUploading(false);
		}
	}

	return <div className="ad-product-draft-editor">
		<div className="ad-product-draft-editor-heading">
			<div><span className="ad-eyebrow">EDITING DRAFT</span><h4>Listing details and storefront preview</h4></div>
			<span className={`ad-status ${heroUrl.includes("/supplier-edited/") ? "ad-status--published" : "ad-status--pending"}`}>
				{heroUrl.includes("/supplier-edited/") ? "Transparent hero ready" : "Primary image needed"}
			</span>
		</div>
		<div className="ad-product-draft-previews">
			<section className="ad-product-draft-preview">
				<h5>Product card · white background</h5>
				<div className="ad-product-draft-card-image">
					<Image src={previewImageUrl} alt={draft.imageAlt || draft.name} fill unoptimized={previewImageUrl.startsWith("http")} sizes="300px" />
				</div>
				<strong>{draft.name || "Product name"}</strong>
				<small>{submission.brandName}</small>
				<span>{formatPrice(draft.retailPriceAmount || 0, draft.currency)}</span>
				{!heroUrl.includes("/supplier-edited/") && <small>The uploaded photo is a temporary preview; upload a transparent PNG for the consistent white card.</small>}
			</section>
			<section className="ad-product-draft-preview">
				<h5>Detail page · first photo and gallery</h5>
				<div className="ad-product-draft-detail-image">
					<Image src={previewImages[0]} alt={draft.imageAlt || draft.name} fill unoptimized={previewImages[0].startsWith("http")} sizes="400px" />
				</div>
				<div className="ad-product-draft-thumbnails">
					{previewImages.map((url, index) => <span key={`${url}-${index}`} className={index === 0 ? "is-primary" : ""}>
						<Image src={url} alt={index === 0 ? draft.imageAlt || draft.name : `${draft.name} detail ${index}`} fill unoptimized={url.startsWith("http")} sizes="64px" />
					</span>)}
				</div>
				<strong>{draft.name || "Product name"}</strong>
				<small>{submission.brandName} · {availableCategories.find((category) => category.id === draft.categoryId)?.name ?? "Category"}</small>
				<span>{formatPrice(draft.retailPriceAmount || 0, draft.currency)}</span>
				<p>{draft.description || "Product description preview"}</p>
				<p><strong>Materials:</strong> {draft.materials || "Not set"} · <strong>Size:</strong> {draft.sizeTier || "Not specified"} {draft.dimensions || ""}</p>
			</section>
		</div>
		<div className="ad-product-cutout-upload">
			<label htmlFor={`product-cutout-${submission.id}`}>Transparent primary PNG</label>
			<p>Upload the manually prepared cutout (transparent pixels required, PNG up to 10 MB). It becomes the product-card image and detail photo 1.</p>
			<input id={`product-cutout-${submission.id}`} type="file" accept="image/png" disabled={uploading || busy} onChange={(event) => {
				void uploadCutout(event.currentTarget.files?.[0]);
				event.currentTarget.value = "";
			}} />
			{uploading && <span>Uploading image…</span>}
		</div>
		<form className="ad-product-draft-form" onSubmit={(event) => void saveDraft(event)}>
			<div className="ad-product-draft-fields">
				<label>Product name<input required minLength={2} maxLength={240} value={draft.name} onChange={(event) => updateDraft("name", event.target.value)} /></label>
				<label>Store category<select required value={draft.categoryId} onChange={(event) => updateDraft("categoryId", event.target.value)}>{availableCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
				<label className="ad-product-draft-field-wide">Description<textarea required minLength={20} maxLength={5000} rows={4} value={draft.description} onChange={(event) => updateDraft("description", event.target.value)} /></label>
				<label className="ad-product-draft-field-wide">Materials<input required minLength={2} maxLength={3000} value={draft.materials} onChange={(event) => updateDraft("materials", event.target.value)} /></label>
				<label>Currency<select value={draft.currency} onChange={(event) => updateDraft("currency", event.target.value as AdminSupplierProductDraftInput["currency"])}>{["JPY", "USD", "EUR", "GBP", "KRW", "IDR"].map((currency) => <option key={currency}>{currency}</option>)}</select></label>
				<label>Wholesale cost<input type="number" min={1} step={1} required value={draft.costAmount} onChange={(event) => updateDraft("costAmount", Number(event.target.value))} /></label>
				<label>Storefront retail price (admin controlled)<input type="number" min={1} step={1} required value={draft.retailPriceAmount} onChange={(event) => updateDraft("retailPriceAmount", Number(event.target.value))} /></label>
				<label>Production capacity<input type="number" min={0} step={1} required value={draft.productionCapacity} onChange={(event) => updateDraft("productionCapacity", Number(event.target.value))} /></label>
				<label>Minimum order quantity<input type="number" min={1} step={1} required value={draft.minimumOrderQuantity} onChange={(event) => updateDraft("minimumOrderQuantity", Number(event.target.value))} /></label>
				<label>Lead time (days)<input type="number" min={0} step={1} required value={draft.leadTimeDays} onChange={(event) => updateDraft("leadTimeDays", Number(event.target.value))} /></label>
				<label>Product type<input maxLength={100} value={draft.productType ?? ""} onChange={(event) => updateDraft("productType", event.target.value || null)} /></label>
				<label>Size tier<select value={draft.sizeTier ?? ""} onChange={(event) => updateDraft("sizeTier", (event.target.value || null) as AdminSupplierProductDraftInput["sizeTier"])}><option value="">Not specified</option>{["Small", "Medium", "Large", "XL"].map((tier) => <option key={tier}>{tier}</option>)}</select></label>
				<label>Dimensions<input maxLength={80} value={draft.dimensions ?? ""} onChange={(event) => updateDraft("dimensions", event.target.value || null)} /></label>
				<label>Image alt text<input required minLength={2} maxLength={500} value={draft.imageAlt} onChange={(event) => updateDraft("imageAlt", event.target.value)} /></label>
				<label>Weight (grams)<input type="number" min={0} step={1} value={draft.weightGrams ?? ""} onChange={(event) => updateDraft("weightGrams", event.target.value === "" ? null : Number(event.target.value))} /></label>
				<label>Edition count<input type="number" min={1} step={1} value={draft.editionCount ?? ""} onChange={(event) => updateDraft("editionCount", event.target.value === "" ? null : Number(event.target.value))} /></label>
				<label>Estimated delivery date<input type="date" value={draft.estimatedDeliveryDate ?? ""} onChange={(event) => updateDraft("estimatedDeliveryDate", event.target.value || null)} /></label>
				<label>Shipping country codes<input placeholder="JP, US, GB" value={draft.shippingCountries?.join(", ") ?? ""} onChange={(event) => updateDraft("shippingCountries", event.target.value.trim() ? [...new Set(event.target.value.split(",").map((country) => country.trim().toUpperCase()).filter(Boolean))] : null)} /><small>Leave blank to use the current general shipping rules.</small></label>
				<label className="ad-product-draft-checkbox"><input type="checkbox" checked={draft.onlyAtPonyo} onChange={(event) => updateDraft("onlyAtPonyo", event.target.checked)} />Ponyo exclusive</label>
			</div>
			<fieldset className="ad-product-gallery-selection">
				<legend>Detail gallery photos (primary PNG stays first)</legend>
				{submission.images.map((image, index) => {
					const galleryPosition = draft.galleryImageIndexes.indexOf(index);
					return <div className="ad-product-gallery-selection-item" key={`${submission.id}-gallery-${index}`}>
						<label>
							<input type="checkbox" checked={galleryPosition >= 0} onChange={(event) => {
								if (event.target.checked && draft.galleryImageIndexes.length >= 4) {
									setEditorError("Choose up to four additional gallery photos.");
									return;
								}
								updateDraft("galleryImageIndexes", event.target.checked
									? [...draft.galleryImageIndexes, index]
									: draft.galleryImageIndexes.filter((selected) => selected !== index));
							}} />
							<span className="ad-product-gallery-selection-image"><Image src={image} alt="" fill unoptimized sizes="64px" /></span>
							Photo {index + 1}{image === heroUrl ? " · current primary source" : ""}
						</label>
						{galleryPosition >= 0 && <span className="ad-product-gallery-order">
							<span>#{galleryPosition + 1}</span>
							<button type="button" aria-label={`Move photo ${index + 1} earlier`} disabled={galleryPosition === 0} onClick={() => moveGalleryImage(index, -1)}>↑</button>
							<button type="button" aria-label={`Move photo ${index + 1} later`} disabled={galleryPosition === draft.galleryImageIndexes.length - 1} onClick={() => moveGalleryImage(index, 1)}>↓</button>
						</span>}
					</div>;
				})}
			</fieldset>
			{editorError && <p className="ad-product-draft-error" role="alert">{editorError}</p>}
			{editorNotice && <p className="ad-product-draft-notice" role="status">{editorNotice}</p>}
			<div className="ad-row-actions">
				<button className="ad-row-action" type="submit" disabled={saving || uploading || busy}>{saving ? "Saving…" : "Save draft changes"}</button>
				<button className="ad-row-action" type="button" disabled={saving || uploading || busy || !heroUrl.includes("/supplier-edited/")} onClick={() => void saveAndPublish()}>Publish to storefront</button>
				<span>Publishing is separate; checkout remains off until enabled by Admin.</span>
			</div>
		</form>
	</div>;
}

export default function AdminPortalPage() {
	const { formatPrice, language, setLanguage, t } = useLocalization();
	const ui = (key: string, fallback: string, values?: Record<string, string | number>) => t(`admin.ui.${key}`, fallback, values);
	const [admin, setAdmin] = useState<AdminIdentity | null>(null);
	const [dashboard, setDashboard] = useState<AdminDashboard | null>(null);
	const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
	const [analyticsRange, setAnalyticsRange] = useState<AdminAnalytics["period"]["range"]>("30d");
	const [orders, setOrders] = useState<OrderPage>({ items: [], total: 0, limit: 10, offset: 0 });
	const [products, setProducts] = useState<ProductPage>({ items: [], total: 0, limit: 10, offset: 0 });
	const [productCategories, setProductCategories] = useState<ProductCategory[]>([]);
	const [waitlistProducts, setWaitlistProducts] = useState<AdminListPage<AdminWaitlistProduct>>({ items: [], total: 0, limit: 10, offset: 0 });
	const [waitlistEntries, setWaitlistEntries] = useState<AdminWaitlistEntryPage | null>(null);
	const [selectedWaitlistProductId, setSelectedWaitlistProductId] = useState("");
	const [waitlistConfirmProductId, setWaitlistConfirmProductId] = useState("");
	const [waitlistEntriesLoading, setWaitlistEntriesLoading] = useState(false);
	const [suppliers, setSuppliers] = useState<AdminSupplier[]>([]);
	const [supplierOfferChanges, setSupplierOfferChanges] = useState<AdminSupplierOfferChange[]>([]);
	const [brands, setBrands] = useState<AdminBrand[]>([]);
	const [reservationProducts, setReservationProducts] = useState<AdminProduct[]>([]);
	const [interestProducts, setInterestProducts] = useState<AdminProduct[]>([]);
	const [reservationTab, setReservationTab] = useState<"reservations" | "interests">("reservations");
	const [reservationReportFilters, setReservationReportFilters] = useState<DemandReportFilters>({ query: "", country: "", sort: "most" });
	const [interestReportFilters, setInterestReportFilters] = useState<DemandReportFilters>({ query: "", country: "", sort: "most" });
	const [reservationEntries, setReservationEntries] = useState<AdminReservationPage>({ items: [], total: 0, limit: 10, offset: 0 });
	const [reservationFilters, setReservationFilters] = useState({ productId: "", country: "", query: "" });
	const [appliedReservationFilters, setAppliedReservationFilters] = useState({ productId: "", country: "", query: "" });
	const [reservationEntriesLoading, setReservationEntriesLoading] = useState(false);
	const [reservationExporting, setReservationExporting] = useState(false);
	const [emailInboxStatus, setEmailInboxStatus] = useState<AdminEmailInboxStatus | null>(null);
	const [emailThreads, setEmailThreads] = useState<AdminEmailThread[]>([]);
	const [emailInboxSummary, setEmailInboxSummary] = useState<AdminEmailInboxSummary | null>(null);
	const [emailThreadTotal, setEmailThreadTotal] = useState(0);
	const [emailMailboxKey, setEmailMailboxKey] = useState("");
	const [emailStatusFilter, setEmailStatusFilter] = useState<EmailStatusFilter>("all");
	const [emailThreadKey, setEmailThreadKey] = useState("");
	const [emailThread, setEmailThread] = useState<AdminEmailThreadDetail | null>(null);
	const [emailThreadLoading, setEmailThreadLoading] = useState(false);
	const [emailQuery, setEmailQuery] = useState("");
	const [emailReplyBody, setEmailReplyBody] = useState("");
	const [emailReplyTemplate, setEmailReplyTemplate] = useState("");
	const [emailReplyIdempotencyKey, setEmailReplyIdempotencyKey] = useState("");
	const [emailReplyIdempotencyScope, setEmailReplyIdempotencyScope] = useState("");
	const [makerApplications, setMakerApplications] = useState<AdminMakerApplication[]>([]);
	const [makerOnboardings, setMakerOnboardings] = useState<MakerOnboarding[]>([]);
	const [productSubmissions, setProductSubmissions] = useState<AdminSupplierProductSubmission[]>([]);
	const [customers, setCustomers] = useState<AdminListPage<AdminCustomer>>({ items: [], total: 0, limit: 10, offset: 0 });
	const [newsletterSubscribers, setNewsletterSubscribers] = useState<AdminNewsletterPage>({ items: [], total: 0, subscribedCount: 0, limit: 10, offset: 0 });
	const [newsletterCampaignSubject, setNewsletterCampaignSubject] = useState("");
	const [newsletterCampaignBody, setNewsletterCampaignBody] = useState("");
	const [newsletterCampaignConfirmOpen, setNewsletterCampaignConfirmOpen] = useState(false);
	const [newsletterCampaignRequestId, setNewsletterCampaignRequestId] = useState("");
	const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>([]);
	const [newAdmin, setNewAdmin] = useState({ firstName: "", lastName: "", email: "", password: "" });
	const [editingAdmin, setEditingAdmin] = useState<AdminAccountEditDraft | null>(null);
	const [section, setSection] = useState<AdminSection>("dashboard");
	const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
	const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
	const mobileNavigationTriggerRef = useRef<HTMLButtonElement>(null);
	const mobileNavigationRef = useRef<HTMLElement | null>(null);
	const [query, setQuery] = useState("");
	const [publishedFilter, setPublishedFilter] = useState<"all" | "published" | "pending">("all");
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [busyId, setBusyId] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [selectedOrderId, setSelectedOrderId] = useState("");
	const [orderDetail, setOrderDetail] = useState<AdminOrderDetail | null>(null);
	const [tablePaging, setTablePaging] = useState<Record<AdminTableId, TablePaging>>({
		orders: { page: 0, pageSize: 10 },
		products: { page: 0, pageSize: 10 },
		reservations: { page: 0, pageSize: 10 },
		interests: { page: 0, pageSize: 10 },
		"reservation-entries": { page: 0, pageSize: 10 },
		waitlist: { page: 0, pageSize: 10 },
		"waitlist-entries": { page: 0, pageSize: 10 },
		"maker-applications": { page: 0, pageSize: 10 },
		suppliers: { page: 0, pageSize: 10 },
		customers: { page: 0, pageSize: 10 },
		newsletter: { page: 0, pageSize: 10 },
		"admin-accounts": { page: 0, pageSize: 10 },
		fulfillment: { page: 0, pageSize: 10 },
		brands: { page: 0, pageSize: 10 },
	});
	const reservationEntryPageSize = tablePaging["reservation-entries"].pageSize;
	const refreshVisibleDataRef = useRef<() => Promise<void>>(async () => {});
	const lastAutoRefreshAtRef = useRef(0);
	const selectedOrderIdRef = useRef(selectedOrderId);
	const emailThreadKeyRef = useRef(emailThreadKey);
	const [collapsedTables, setCollapsedTables] = useState<Record<AdminTableId, boolean>>({
		orders: false,
		products: false,
		reservations: false,
		interests: false,
		"reservation-entries": false,
		waitlist: false,
		"waitlist-entries": false,
		"maker-applications": false,
		suppliers: false,
		customers: false,
		newsletter: false,
		"admin-accounts": false,
		fulfillment: false,
		brands: false,
	});

	const loadReservationEntries = useCallback(async (
		offset: number,
		filters = appliedReservationFilters,
		limit = reservationEntryPageSize,
	) => {
		setReservationEntriesLoading(true);
		setError("");
		try {
			const result = await ponyoApi.listAdminReservationEntries({
				productId: filters.productId || undefined,
				country: filters.country || undefined,
				q: filters.query.trim() || undefined,
				limit,
				offset,
			});
			setReservationEntries(result);
			setAppliedReservationFilters(filters);
			setTablePaging((current) => ({ ...current, "reservation-entries": { page: Math.floor(offset / limit), pageSize: limit } }));
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setReservationEntriesLoading(false);
		}
	}, [appliedReservationFilters, reservationEntryPageSize, t]);

	const loadWaitlistEntries = useCallback(async (productId: string, offset: number, limit: number) => {
		setWaitlistEntriesLoading(true);
		setError("");
		try {
			setWaitlistEntries(await ponyoApi.listAdminWaitlistEntries(productId, limit, offset));
			setTablePaging((current) => ({ ...current, "waitlist-entries": { page: Math.floor(offset / limit), pageSize: limit } }));
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setWaitlistEntriesLoading(false);
		}
	}, [t]);

	const loadSection = useCallback(async (target: AdminSection, search = query, page = 0, pageSize?: number) => {
		setError("");
		try {
			switch (target) {
				case "dashboard":
					setDashboard(await ponyoApi.getAdminDashboard());
					break;
				case "analytics":
					setAnalytics(await ponyoApi.getAdminAnalytics(analyticsRange));
					break;
				case "orders":
					{
						const size = pageSize ?? tablePaging.orders.pageSize;
						setOrders(await ponyoApi.listAdminOrders(search, size, {}, page * size));
						setTablePaging((current) => ({ ...current, orders: { page, pageSize: size } }));
					}
				break;
				case "fulfillment":
					{
						const size = pageSize ?? tablePaging.fulfillment.pageSize;
						setOrders(await ponyoApi.listAdminOrders(search, size, { paymentStatus: "paid" }, page * size));
						setTablePaging((current) => ({ ...current, fulfillment: { page, pageSize: size } }));
					}
					setDashboard(await ponyoApi.getAdminDashboard());
					break;
				case "products":
					{
						const size = pageSize ?? tablePaging.products.pageSize;
						const [productPage, categories, submissions] = await Promise.all([
							ponyoApi.listAdminProducts(search, publishedFilter === "all" ? undefined : publishedFilter === "published", size, page * size),
							ponyoApi.listProductCategories(),
							ponyoApi.listAdminSupplierProductSubmissions(),
						]);
						setProducts(productPage);
						setProductCategories(categories);
						setProductSubmissions(submissions);
						setTablePaging((current) => ({ ...current, products: { page, pageSize: size } }));
					}
				break;
				case "reservations":
					{
						const [reservations, interests] = await Promise.all([
							ponyoApi.listAdminReservations(),
							ponyoApi.listAdminInterests(),
						]);
						setReservationProducts(reservations);
						setInterestProducts(interests);
					}
					await loadReservationEntries(
						tablePaging["reservation-entries"].page * tablePaging["reservation-entries"].pageSize,
						appliedReservationFilters,
						tablePaging["reservation-entries"].pageSize,
					);
					break;
				case "waitlist":
					{
						const size = pageSize ?? tablePaging.waitlist.pageSize;
						setWaitlistProducts(await ponyoApi.listAdminWaitlist(search, size, page * size));
						setTablePaging((current) => ({ ...current, waitlist: { page, pageSize: size } }));
					}
					if (selectedWaitlistProductId) {
						const entriesPaging = tablePaging["waitlist-entries"];
						await loadWaitlistEntries(
							selectedWaitlistProductId,
							entriesPaging.page * entriesPaging.pageSize,
							entriesPaging.pageSize,
						);
					}
					break;
				case "maker-applications":
					{
						const [applications, onboardings] = await Promise.all([
							ponyoApi.listAdminMakerApplications(),
							ponyoApi.listAdminMakerOnboardings(),
						]);
						setMakerApplications(applications);
						setMakerOnboardings(onboardings);
					}
					break;
				case "suppliers":
				{
					const [supplierRows, changeRows] = await Promise.all([
						ponyoApi.listAdminSuppliers(),
						ponyoApi.listAdminSupplierOfferChanges(),
					]);
					setSuppliers(supplierRows);
					setSupplierOfferChanges(changeRows);
				}
				break;
				case "brands":
					setBrands(await ponyoApi.listAdminBrands());
					break;
				case "customers":
					{
						const size = pageSize ?? tablePaging.customers.pageSize;
						setCustomers(await ponyoApi.listAdminCustomers(search, size, page * size));
						setTablePaging((current) => ({ ...current, customers: { page, pageSize: size } }));
					}
					break;
				case "newsletter":
					{
						const size = pageSize ?? tablePaging.newsletter.pageSize;
						setNewsletterSubscribers(await ponyoApi.listAdminNewsletterSubscriptions(search, size, page * size));
						setTablePaging((current) => ({ ...current, newsletter: { page, pageSize: size } }));
					}
					break;
				case "admin-accounts":
					setAdminAccounts(await ponyoApi.listAdminAccounts());
					break;
				case "email-inbox": {
					const status = await ponyoApi.getAdminEmailInboxStatus();
					setEmailInboxStatus(status);
					const mailboxKey = status.mailboxes.some((mailbox) => mailbox.key === emailMailboxKey)
						? emailMailboxKey
						: status.mailboxes[0]?.key ?? "";
					setEmailMailboxKey(mailboxKey);
					const inbox = await ponyoApi.listAdminEmailThreads(emailQuery, 100, 0, {
						mailboxKey: mailboxKey || undefined,
						status: emailStatusFilter,
					});
					setEmailThreads(inbox.items);
					setEmailInboxSummary(inbox.summary);
					setEmailThreadTotal(inbox.total);
					break;
				}
			}
		} catch (requestError) {
			setError(messageFor(requestError, t));
		}
	}, [analyticsRange, appliedReservationFilters, emailMailboxKey, emailQuery, emailStatusFilter, loadReservationEntries, loadWaitlistEntries, publishedFilter, query, selectedWaitlistProductId, tablePaging, t]);

	const loadAnalytics = useCallback(async (range = analyticsRange) => {
		setError("");
		try {
			setAnalytics(await ponyoApi.getAdminAnalytics(range));
		} catch (requestError) {
			setError(messageFor(requestError, t));
		}
	}, [analyticsRange, t]);

	const loadEmailThreads = useCallback(async (
		search = emailQuery,
		mailboxKey = emailMailboxKey,
		filter = emailStatusFilter,
	) => {
		setError("");
		try {
			const inbox = await ponyoApi.listAdminEmailThreads(search, 100, 0, {
				mailboxKey: mailboxKey || undefined,
				status: filter,
			});
			setEmailThreads(inbox.items);
			setEmailInboxSummary(inbox.summary);
			setEmailThreadTotal(inbox.total);
		} catch (requestError) {
			setError(messageFor(requestError, t));
		}
	}, [emailMailboxKey, emailQuery, emailStatusFilter, t]);

	const refreshAll = useCallback(async () => {
		setRefreshing(true);
		await refreshVisibleDataRef.current();
		setRefreshing(false);
	}, []);

	const refreshVisibleData = useCallback(async () => {
		const paging = tableIdBySection[section] ? tablePaging[tableIdBySection[section]!] : undefined;
		await loadSection(section, query, paging?.page, paging?.pageSize);
		if (section === "orders" && selectedOrderId) {
			const orderId = selectedOrderId;
			try {
				const detail = await ponyoApi.getAdminOrder(orderId);
				if (selectedOrderIdRef.current === orderId) setOrderDetail(detail);
			} catch (requestError) {
				setError(messageFor(requestError, t));
			}
		}
		if (section === "email-inbox" && emailThreadKey) {
			const threadKey = emailThreadKey;
			try {
				const detail = await ponyoApi.getAdminEmailThread(threadKey);
				if (emailThreadKeyRef.current === threadKey) setEmailThread(detail);
			} catch (requestError) {
				setError(messageFor(requestError, t));
			}
		}
	}, [emailThreadKey, loadSection, query, section, selectedOrderId, t, tablePaging]);

	useEffect(() => {
		selectedOrderIdRef.current = selectedOrderId;
		emailThreadKeyRef.current = emailThreadKey;
		refreshVisibleDataRef.current = refreshVisibleData;
	}, [emailThreadKey, refreshVisibleData, selectedOrderId]);

	useEffect(() => {
		if (!mobileNavigationOpen) return;
		mobileNavigationRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
		const closeOnEscape = (event: KeyboardEvent) => {
			if (event.key !== "Escape") return;
			setMobileNavigationOpen(false);
			mobileNavigationTriggerRef.current?.focus();
		};
		window.addEventListener("keydown", closeOnEscape);
		return () => window.removeEventListener("keydown", closeOnEscape);
	}, [mobileNavigationOpen]);

	useEffect(() => {
		let active = true;
		void ponyoApi.getAdminMe().then(async (identity) => {
			if (!active) return;
			setAdmin(identity);
			const overview = await ponyoApi.getAdminDashboard();
			if (active) setDashboard(overview);
		}).catch((requestError: unknown) => {
			if (active && requestError instanceof ApiNotConfiguredError) setError(messageFor(requestError, t));
		}).finally(() => {
			if (active) setLoading(false);
		});
		return () => { active = false; };
	}, [t]);

	useEffect(() => {
		if (!admin || !selectedOrderId || section !== "orders") return;
		let active = true;
		void ponyoApi.getAdminOrder(selectedOrderId).then((row) => { if (active) setOrderDetail(row); })
			.catch((requestError: unknown) => { if (active) setError(messageFor(requestError, t)); });
		return () => { active = false; };
	}, [admin, section, selectedOrderId, t]);

	useEffect(() => {
		if (!admin) return;
		const refreshWhenActive = () => {
			if (document.visibilityState !== "visible") return;
			const now = Date.now();
			if (now - lastAutoRefreshAtRef.current < 3000) return;
			lastAutoRefreshAtRef.current = now;
			void refreshVisibleDataRef.current();
		};
		const timer = window.setInterval(refreshWhenActive, 15000);
		window.addEventListener("focus", refreshWhenActive);
		document.addEventListener("visibilitychange", refreshWhenActive);
		return () => {
			window.clearInterval(timer);
			window.removeEventListener("focus", refreshWhenActive);
			document.removeEventListener("visibilitychange", refreshWhenActive);
		};
	}, [admin]);

	const productView = products.items;
	const visibleRows = <T,>(rows: T[], id: AdminTableId) => {
		const { page, pageSize } = tablePaging[id];
		return rows.slice(page * pageSize, (page + 1) * pageSize);
	};
	const changeTablePage = (id: AdminTableId, page: number) => {
		setTablePaging((current) => ({ ...current, [id]: { ...current[id], page } }));
		if (id === "orders" || id === "fulfillment" || id === "products" || id === "customers" || id === "newsletter" || id === "waitlist") {
			void loadSection(id === "fulfillment" ? "fulfillment" : id, query, page);
		} else if (id === "reservation-entries") {
			void loadReservationEntries(page * tablePaging[id].pageSize);
		} else if (id === "waitlist-entries" && selectedWaitlistProductId) {
			void loadWaitlistEntries(selectedWaitlistProductId, page * tablePaging[id].pageSize, tablePaging[id].pageSize);
		}
	};
	const changeTablePageSize = (id: AdminTableId, pageSize: number) => {
		setTablePaging((current) => ({ ...current, [id]: { page: 0, pageSize } }));
		if (id === "orders" || id === "fulfillment" || id === "products" || id === "customers" || id === "newsletter" || id === "waitlist") {
			void loadSection(id === "fulfillment" ? "fulfillment" : id, query, 0, pageSize);
		} else if (id === "reservation-entries") {
			void loadReservationEntries(0, appliedReservationFilters, pageSize);
		} else if (id === "waitlist-entries" && selectedWaitlistProductId) {
			void loadWaitlistEntries(selectedWaitlistProductId, 0, pageSize);
		}
	};
	const toggleTableCollapsed = (id: AdminTableId) => {
		setCollapsedTables((current) => ({ ...current, [id]: !current[id] }));
	};
	const changeDemandFilters = (id: "reservations" | "interests", filters: DemandReportFilters) => {
		if (id === "reservations") setReservationReportFilters(filters);
		else setInterestReportFilters(filters);
		setTablePaging((current) => ({ ...current, [id]: { ...current[id], page: 0 } }));
	};
	const reservationCountryTotals = useMemo(() => aggregateReservationsByCountry(reservationProducts), [reservationProducts]);
	const interestCountries = useMemo(() => [...new Set(interestProducts.flatMap((product) => product.interestsByCountry?.map((entry) => entry.country) ?? []))].sort(), [interestProducts]);
	const reservationReportProducts = useMemo(
		() => filterAndSortDemandProducts(reservationProducts, "reservations", reservationReportFilters.query, reservationReportFilters.country, reservationReportFilters.sort),
		[reservationProducts, reservationReportFilters],
	);
	const interestReportProducts = useMemo(
		() => filterAndSortDemandProducts(interestProducts, "interests", interestReportFilters.query, interestReportFilters.country, interestReportFilters.sort),
		[interestProducts, interestReportFilters],
	);
	const analyticsTrendSeries = useMemo(() => {
		if (!analytics) return [];
		const existing = new Map(analytics.series.map((row) => [row.period.slice(0, 10), row]));
		const end = analytics.period.to.slice(0, 10);
		const start = analytics.period.bucket === "month"
			? analytics.series[0]?.period.slice(0, 10) ?? `${end.slice(0, 7)}-01`
			: analytics.period.from?.slice(0, 10) ?? end;
		const cursor = new Date(`${start}T00:00:00.000Z`);
		const last = new Date(`${end}T00:00:00.000Z`);
		if (analytics.period.bucket === "month") cursor.setUTCDate(1);
		const periods: string[] = [];
		while (cursor <= last) {
			periods.push(cursor.toISOString().slice(0, 10));
			if (analytics.period.bucket === "month") cursor.setUTCMonth(cursor.getUTCMonth() + 1);
			else cursor.setUTCDate(cursor.getUTCDate() + 1);
		}
		return periods.map((period) => existing.get(period) ?? {
			period, orders: 0, paidOrders: 0, reservations: 0, interests: 0, newCustomers: 0,
		});
	}, [analytics]);

	function closeMobileNavigation() {
		setMobileNavigationOpen(false);
		mobileNavigationTriggerRef.current?.focus();
	}

	function navigateSection(target: AdminSection) {
		if (mobileNavigationOpen) mobileNavigationTriggerRef.current?.focus();
		setMobileNavigationOpen(false);
		setSection(target);
		setQuery("");
		setSelectedOrderId("");
		setOrderDetail(null);
		if (target !== "waitlist") {
			setSelectedWaitlistProductId("");
			setWaitlistEntries(null);
		}
		setError("");
		if (target !== "dashboard") void loadSection(target, "");
	}

	async function exportReservationEntries() {
		setReservationExporting(true);
		setError("");
		try {
			const file = await ponyoApi.downloadAdminReservationsXlsx({
				productId: appliedReservationFilters.productId || undefined,
				country: appliedReservationFilters.country || undefined,
				q: appliedReservationFilters.query.trim() || undefined,
			});
			const url = URL.createObjectURL(file);
			const link = document.createElement("a");
			link.href = url;
			link.download = "ponyo-reservations.xlsx";
			document.body.append(link);
			link.click();
			link.remove();
			window.setTimeout(() => URL.revokeObjectURL(url), 0);
			setNotice(t("admin.reservations.export_ready", "Filtered Excel report downloaded."));
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setReservationExporting(false);
		}
	}

	async function createAdminAccount(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setBusyId("create-admin");
		setError("");
		try {
			const account = await ponyoApi.createAdminAccount(newAdmin);
			setAdminAccounts((current) => [...current, account]);
			setNewAdmin({ firstName: "", lastName: "", email: "", password: "" });
			setNotice(ui("admin_account_created", "Admin access created for {{email}}.", { email: account.email }));
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setBusyId("");
		}
	}

	function startAdminAccountEdit(account: AdminAccount) {
		setEditingAdmin({
			id: account.id,
			firstName: account.firstName,
			lastName: account.lastName,
			email: account.email,
			password: "",
		});
		setError("");
		setNotice("");
	}

	async function saveAdminAccount(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!editingAdmin) return;
		const previousAccount = adminAccounts.find((account) => account.id === editingAdmin.id);
		if (!previousAccount) {
			setError(ui("admin_account_missing", "That admin account is no longer available. Refresh and try again."));
			return;
		}
		const credentialsChanged =
			editingAdmin.email.trim().toLowerCase() !== previousAccount.email.toLowerCase() ||
			Boolean(editingAdmin.password);
		setBusyId(editingAdmin.id);
		setError("");
		try {
			const updated = await ponyoApi.updateAdminAccount(editingAdmin.id, {
				firstName: editingAdmin.firstName,
				lastName: editingAdmin.lastName,
				email: editingAdmin.email,
				...(editingAdmin.password ? { password: editingAdmin.password } : {}),
			});
			setAdminAccounts((current) => current.map((account) => account.id === updated.id ? updated : account));
			setEditingAdmin(null);
			if (updated.id === admin?.id && credentialsChanged) {
				setAdmin(null);
				setNotice(ui("admin_account_updated_sign_in", "Your sign-in details changed. Sign in again with the updated credentials."));
			} else {
				if (updated.id === admin?.id) {
					setAdmin((current) => current ? {
						...current,
						firstName: updated.firstName,
						lastName: updated.lastName,
						email: updated.email,
					} : current);
				}
				setNotice(ui("admin_account_updated", "Admin account updated for {{email}}.", { email: updated.email }));
			}
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setBusyId("");
		}
	}

	async function revokeAdminAccount(account: AdminAccount) {
		if (account.id === admin?.id || adminAccounts.length <= 1) {
			setError(ui("admin_access_protected_hint", "You cannot revoke your own or the last admin account."));
			return;
		}
		if (!window.confirm(ui(
			"revoke_admin_confirm",
			"Revoke admin access for {{email}}? The account and its history will be kept.",
			{ email: account.email },
		))) return;
		setBusyId(account.id);
		setError("");
		try {
			await ponyoApi.revokeAdminAccess(account.id);
			setAdminAccounts((current) => current.filter((entry) => entry.id !== account.id));
			if (editingAdmin?.id === account.id) setEditingAdmin(null);
			setNotice(ui("admin_access_revoked", "Admin access revoked for {{email}}. The account and history were kept.", {
				email: account.email,
			}));
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setBusyId("");
		}
	}

	async function openEmailThread(threadKey: string) {
		setEmailThreadKey(threadKey);
		setEmailThreadLoading(true);
		setError("");
		try {
			const detail = await ponyoApi.getAdminEmailThread(threadKey);
			setEmailThread(detail);
			setEmailThreads((current) => current.map((thread) => thread.threadKey === threadKey
				? { ...thread, unreadCount: 0 }
				: thread));
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setEmailThreadLoading(false);
		}
	}

	async function toggleWaitlistProduct(productId: string) {
		if (selectedWaitlistProductId === productId) {
			setSelectedWaitlistProductId("");
			setWaitlistEntries(null);
			setWaitlistConfirmProductId("");
			return;
		}
		setSelectedWaitlistProductId(productId);
		setWaitlistEntries(null);
		setWaitlistConfirmProductId("");
		await loadWaitlistEntries(productId, 0, tablePaging["waitlist-entries"].pageSize);
	}

	async function sendWaitlistAvailability(product: AdminWaitlistProduct) {
		setBusyId(`waitlist:${product.productId}`);
		setError("");
		try {
			const result = await ponyoApi.notifyAdminWaitlist(product.productId);
			setNotice(result.queued
				? ui("waitlist_queued_notice", "Availability emails queued for {{count}} people.", { count: result.queued })
				: ui("waitlist_already_queued", "There are no new alerts to send; this waitlist was already notified or queued."));
			setWaitlistConfirmProductId("");
			await loadSection("waitlist", query, tablePaging.waitlist.page, tablePaging.waitlist.pageSize);
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setBusyId("");
		}
	}

	function reviewNewsletterCampaign(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!newsletterCampaignSubject.trim() || !newsletterCampaignBody.trim() || newsletterSubscribers.subscribedCount === 0) return;
		setNewsletterCampaignRequestId(crypto.randomUUID());
		setNewsletterCampaignConfirmOpen(true);
	}

	async function sendNewsletterCampaign() {
		const subject = newsletterCampaignSubject.trim();
		const body = newsletterCampaignBody.trim();
		if (!subject || !body || !newsletterCampaignRequestId) return;
		setBusyId("newsletter-campaign");
		setError("");
		try {
			const result = await ponyoApi.sendAdminNewsletterCampaign({
				idempotencyKey: newsletterCampaignRequestId,
				subject,
				body,
			});
			setNotice(result.alreadyQueued
				? ui("newsletter_campaign_already_queued", "This newsletter campaign was already queued.")
				: ui("newsletter_campaign_queued", "Newsletter queued for {{queued}} of {{count}} subscribed addresses.", {
					queued: result.queued,
					count: result.recipientCount,
				}));
			setNewsletterCampaignSubject("");
			setNewsletterCampaignBody("");
			setNewsletterCampaignRequestId("");
			setNewsletterCampaignConfirmOpen(false);
			await loadSection("newsletter", query, tablePaging.newsletter.page, tablePaging.newsletter.pageSize);
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setBusyId("");
		}
	}

	async function syncEmailInbox() {
		setBusyId("email-sync");
		setError("");
		try {
			const result = await ponyoApi.syncAdminEmailInbox();
			const status = await ponyoApi.getAdminEmailInboxStatus();
			setEmailInboxStatus(status);
			const inbox = await ponyoApi.listAdminEmailThreads(emailQuery, 100, 0, {
				mailboxKey: emailMailboxKey || undefined,
				status: emailStatusFilter,
			});
			setEmailThreads(inbox.items);
			setEmailInboxSummary(inbox.summary);
			setEmailThreadTotal(inbox.total);
			const failedMailboxes = result.mailboxes.filter((mailbox) => mailbox.lastError);
			setNotice(result.imapConfigured
				? ui("email_sync_complete", "Inbox sync complete. {{mailbox}} mailbox messages and {{portal}} storefront messages added; {{failed}} mailboxes failed.", { mailbox: result.importedMailboxMessages, portal: result.importedPortalMessages, failed: failedMailboxes.length })
				: ui("email_portal_only", "Storefront messages are ready. Configure IMAP to sync your mailbox."));
		} catch (requestError) {
			setError(messageFor(requestError, t));
			try {
				setEmailInboxStatus(await ponyoApi.getAdminEmailInboxStatus());
			} catch (statusError) {
				setError(messageFor(statusError, t));
			}
		} finally {
			setBusyId("");
		}
	}

	async function setEmailThreadArchived(archived: boolean) {
		if (!emailThread) return;
		setBusyId("email-archive");
		setError("");
		try {
			await ponyoApi.setAdminEmailThreadArchived(emailThread.threadKey, archived);
			setEmailThreadKey("");
			setEmailThread(null);
			await loadEmailThreads();
			setNotice(archived
				? ui("email_archived_notice", "Conversation archived. You can find it in Archived.")
				: ui("email_restored_notice", "Conversation moved back to the inbox."));
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setBusyId("");
		}
	}

	async function sendEmailReply(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!emailThread || !emailReplyBody.trim()) return;
		setBusyId("email-reply");
		setError("");
		const body = emailReplyBody.trim();
		const scope = JSON.stringify([emailThread.threadKey, body]);
		const idempotencyKey = emailReplyIdempotencyScope === scope && emailReplyIdempotencyKey
			? emailReplyIdempotencyKey
			: crypto.randomUUID();
		setEmailReplyIdempotencyKey(idempotencyKey);
		setEmailReplyIdempotencyScope(scope);
		try {
			const result = await ponyoApi.replyAdminEmailThread(emailThread.threadKey, {
				body,
				idempotencyKey,
			});
			setEmailReplyBody("");
			setEmailReplyTemplate("");
			setEmailReplyIdempotencyKey("");
			setEmailReplyIdempotencyScope("");
			setNotice(result.alreadyQueued
				? ui("email_reply_already_queued", "This reply was already queued.")
				: ui("email_reply_queued", "Reply queued for delivery."));
			await Promise.all([
				openEmailThread(emailThread.threadKey),
				loadEmailThreads(),
			]);
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setBusyId("");
		}
	}

	async function handleLogin(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setBusyId("login");
		setError("");
		try {
			const identity = await ponyoApi.loginAdmin(email, password);
			setAdmin(identity);
			setPassword("");
			setNotice(ui("login_welcome", "Welcome to Ponyo operations, {{name}}.", { name: identity.firstName || ui("admin_fallback", "Admin") }));
			setDashboard(await ponyoApi.getAdminDashboard());
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setBusyId("");
			setLoading(false);
		}
	}

	async function logout() {
		setBusyId("logout");
		try { await ponyoApi.logoutAdmin(); } catch { /* Session may have expired already. */ }
		setAdmin(null);
		setDashboard(null);
		setOrders({ items: [], total: 0, limit: 50, offset: 0 });
		setProducts({ items: [], total: 0, limit: 100, offset: 0 });
		setSuppliers([]);
		setSupplierOfferChanges([]);
		setCustomers({ items: [], total: 0, limit: 10, offset: 0 });
		setAdminAccounts([]);
		setEmailInboxStatus(null);
		setEmailThreads([]);
		setEmailThread(null);
		setEmailThreadKey("");
		setEmailReplyBody("");
		setEmailReplyIdempotencyKey("");
		setOrderDetail(null);
		setSelectedOrderId("");
		setBusyId("");
	}

	async function togglePublication(product: AdminProduct) {
		setBusyId(product.id);
		try {
			await ponyoApi.setAdminProductPublication(product.id, !product.published);
			setNotice(ui(product.published ? "product_unpublished" : "product_published", product.published ? "{{name}} unpublished." : "{{name}} published.", { name: product.name }));
			await loadSection("products");
			setDashboard(await ponyoApi.getAdminDashboard());
		} catch (requestError) { setError(messageFor(requestError, t)); }
		finally { setBusyId(""); }
	}

	async function toggleProductCheckout(product: AdminProduct) {
		setBusyId(product.id);
		try {
			const updated = await ponyoApi.setAdminProductCheckout(product.id, !product.checkoutEnabled);
			setProducts((current) => ({ ...current, items: current.items.map((item) => item.id === updated.id ? updated : item) }));
			setNotice(`${product.name} checkout ${updated.checkoutEnabled ? "enabled" : "disabled"}.`);
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setBusyId("");
		}
	}

	async function toggleSupplier(supplier: AdminSupplier) {
		setBusyId(supplier.id);
		try {
			await ponyoApi.setAdminSupplierActive(supplier.id, !supplier.active);
			setNotice(ui(supplier.active ? "supplier_paused" : "supplier_activated", supplier.active ? "{{name}} paused." : "{{name}} activated.", { name: supplier.name }));
			await loadSection("suppliers");
			setDashboard(await ponyoApi.getAdminDashboard());
		} catch (requestError) { setError(messageFor(requestError, t)); }
		finally { setBusyId(""); }
	}

	async function decideSupplierOfferChange(change: AdminSupplierOfferChange, decision: "approve" | "reject", isPrimary = false) {
		setBusyId(change.id);
		setError("");
		try {
			await ponyoApi.decideAdminSupplierOfferChange(change.id, { decision, isPrimary });
			setNotice(decision === "approve"
				? `${change.productName} supplier terms approved${isPrimary ? " and primary maker selected" : ""}.`
				: `Changes for ${change.productName} rejected.`);
			await loadSection("suppliers");
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setBusyId("");
		}
	}

	async function planSupplierOrders(order: AdminOrder) {
		setBusyId(order.id);
		try {
			const result = await ponyoApi.planAdminSupplierOrders(order.id);
			setNotice(result.createdPurchaseOrders.length
				? ui(result.createdPurchaseOrders.length === 1 ? "supplier_po_created_one" : "supplier_po_created_other", "Created {{count}} supplier purchase orders.", { count: result.createdPurchaseOrders.length })
				: ui("supplier_routing_current", "Supplier routing is already up to date for this order."));
			await loadSection(section);
			if (selectedOrderId === order.id) setOrderDetail(await ponyoApi.getAdminOrder(order.id));
		} catch (requestError) { setError(messageFor(requestError, t)); }
		finally { setBusyId(""); }
	}

	async function updateMakerApplication(application: AdminMakerApplication, status: MakerApplicationStatus) {
		setBusyId(application.id);
		try {
			const result = await ponyoApi.setAdminMakerApplicationStatus(application.id, status);
			setMakerApplications((current) => current.map((item) => item.id === application.id ? { ...item, status } : item));
			setNotice(status === "accepted"
				? `Application accepted for ${application.makerName}. The onboarding invitation was queued.`
				: ui("application_updated", "Application status updated for {{name}}.", { name: application.makerName }));
			if (result.status === "accepted") await loadSection("maker-applications");
		} catch (requestError) { setError(messageFor(requestError, t)); }
		finally { setBusyId(""); }
	}

	async function decideMakerOnboarding(onboarding: MakerOnboarding, decision: "approve" | "reject") {
		setBusyId(onboarding.id);
		setError("");
		try {
			await ponyoApi.decideAdminMakerOnboarding(onboarding.id, decision);
			setNotice(decision === "approve"
				? `${onboarding.makerName}’s partner setup is approved. A separate Supplier Portal invitation was queued.`
				: `${onboarding.makerName}’s onboarding was rejected.`);
			await Promise.all([
				loadSection("maker-applications"),
				loadSection("suppliers"),
				loadSection("brands"),
			]);
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setBusyId("");
		}
	}

	async function decideProductSubmission(submission: AdminSupplierProductSubmission, decision: "approve" | "reject") {
		setBusyId(submission.id);
		setError("");
		try {
			await ponyoApi.decideAdminSupplierProductSubmission(submission.id, decision);
			setNotice(decision === "approve"
				? `${submission.name} is now an unpublished editing draft. Review the listing, upload its transparent primary PNG, then publish after translations are ready.`
				: `${submission.name} was rejected.`);
			await loadSection("products");
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setBusyId("");
		}
	}

	async function publishApprovedSubmission(submission: AdminSupplierProductSubmission) {
		if (!submission.productId) return;
		setBusyId(submission.id);
		setError("");
		try {
			await ponyoApi.setAdminProductPublication(submission.productId, true);
			setNotice(`${submission.name} was published to the storefront.`);
			await Promise.all([loadSection("products"), ponyoApi.getAdminDashboard().then(setDashboard)]);
		} catch (requestError) {
			setError(messageFor(requestError, t));
		} finally {
			setBusyId("");
		}
	}

	if (loading) return <main className="ad-boot"><Image src="/ponyo-jellyfish.png" alt="" width={44} height={44} /><span>{ui("loading", "Opening Ponyo control room…")}</span></main>;

	if (!admin) return <main className="ad-login-page">
		<div className="ad-login-glow ad-login-glow--one" /><div className="ad-login-glow ad-login-glow--two" />
		<div className="ad-login-topbar"><Link className="ad-wordmark" href="/" aria-label={ui("home", "Ponyo home")}><Image src="/ponyo-jellyfish.png" alt="" width={42} height={42} /><span>PONYO<small>{ui("operations", "MARKETPLACE OPERATIONS")}</small></span></Link><AdminLanguageSelect language={language} setLanguage={setLanguage} label={ui("language", "Language")} /></div>
		<section className="ad-login-card"><div className="ad-login-art"><Image src="/ponyo-jellyfish.png" alt="" width={75} height={75} /><span>✦</span><i>✧</i></div><p className="ad-eyebrow">{ui("control_room", "THE PONYO CONTROL ROOM")}</p><h1>{ui("login_title_lead", "Good things,")}<br /><em>{ui("login_title_accent", "under control.")}</em></h1><p className="ad-login-copy">{ui("login_body", "Sign in to manage Ponyo’s curated marketplace, partners and operations.")}</p>
			{error && <div className="ad-alert ad-alert--error" role="alert">{error}</div>}
			<form className="ad-login-form" onSubmit={handleLogin}><label>{ui("email", "Admin email")}<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder={ui("email_placeholder", "you@ponyo.com")} /></label><label>{ui("password", "Password")}<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={ui("password_placeholder", "Your secure password")} /></label><button className="ad-primary-button" type="submit" disabled={busyId === "login"}>{busyId === "login" ? ui("signing_in", "Signing in…") : ui("enter_dashboard", "Enter admin dashboard")}<span>↗</span></button></form>
			<p className="ad-login-footnote">{ui("login_footnote", "Admin access is provisioned by Ponyo operations. Customer and supplier accounts cannot enter.")}</p>
		</section><footer className="ad-login-footer">{ui("login_footer", "One thoughtful detail at a time")} <span>♡</span></footer>
	</main>;

	const metrics = dashboard?.metrics;
	const cards = [
		[ui("metric_total_orders", "TOTAL ORDERS"), metrics?.totalOrders ?? 0, ui("metric_marketplace_orders", "Marketplace orders"), "peach"],
		[ui("metric_paid_orders", "PAID ORDERS"), metrics?.paidOrders ?? 0, ui("metric_payment_received", "Payment received"), "mint"],
		[ui("metric_active_suppliers", "ACTIVE SUPPLIERS"), metrics?.activeSuppliers ?? 0, ui("metric_partners", "Marketplace partners"), "lilac"],
		[ui("metric_live_products", "LIVE PRODUCTS"), metrics?.activeProducts ?? 0, ui("metric_unpublished", "{{count}} unpublished", { count: metrics?.unpublishedProducts ?? 0 }), "blue"],
		[ui("metric_fulfillment_queue", "FULFILLMENT QUEUE"), metrics?.ordersAwaitingFulfillment ?? 0, ui("metric_paid_followup", "Paid orders to follow up"), "peach"],
		[ui("metric_low_availability", "LOW AVAILABILITY"), metrics?.lowAvailabilityVariants ?? 0, ui("metric_low_stock", "Variants at 3 units or less"), "mint"],
	] as const;
	const emailStatusCounts = emailInboxSummary?.byMailbox[emailMailboxKey];
	const configuredEmailMailboxes = emailInboxStatus?.mailboxes.filter((mailbox) => mailbox.imapConfigured).length ?? 0;
	const connectedEmailMailboxes = emailInboxStatus?.mailboxes.filter((mailbox) =>
		mailbox.imapConfigured && Boolean(mailbox.lastSyncedAt) && !mailbox.lastError,
	).length ?? 0;
	const unconfiguredEmailMailboxes = emailInboxStatus?.mailboxes.filter((mailbox) => !mailbox.imapConfigured) ?? [];
	const emailFilterOptions: Array<{ key: EmailStatusFilter; label: string; count: number }> = [
		{ key: "all", label: ui("email_filter_all", "All"), count: emailStatusCounts?.total ?? emailThreadTotal },
		{ key: "unread", label: ui("email_filter_unread", "Unread"), count: emailStatusCounts?.unread ?? 0 },
		{ key: "needs_reply", label: ui("email_filter_needs_reply", "Needs reply"), count: emailStatusCounts?.needsReply ?? 0 },
		{ key: "replied", label: ui("email_filter_replied", "Replied"), count: emailStatusCounts?.replied ?? 0 },
		{ key: "pending", label: ui("email_filter_pending", "Pending"), count: emailStatusCounts?.pending ?? 0 },
		{ key: "failed", label: ui("email_filter_failed", "Failed"), count: emailStatusCounts?.failed ?? 0 },
		{ key: "archived", label: ui("email_filter_archived", "Archived"), count: emailStatusCounts?.archived ?? 0 },
	];
	const dashboardGreeting = adminGreetingKey();
	const notificationCounts = dashboard?.notifications;
	const allNotificationItems: Array<{ id: string; count: number; title: string; detail: string; section: AdminSection }> = [
		{ id: "unread-emails", count: notificationCounts?.unreadEmailThreads ?? 0, title: ui("notification_unread_emails", "Unread inbox threads"), detail: ui("notification_unread_emails_detail", "Customer email conversations waiting to be read."), section: "email-inbox" },
		{ id: "contact-requests", count: notificationCounts?.openContactRequests ?? 0, title: ui("notification_contact_requests", "Contact requests to follow up"), detail: ui("notification_contact_requests_detail", "Storefront messages still marked as received."), section: "email-inbox" },
		{ id: "products", count: notificationCounts?.productsToReview ?? 0, title: ui("notification_products", "Products to review"), detail: ui("notification_products_detail", "Unpublished product listings."), section: "products" },
		{ id: "applications", count: notificationCounts?.applicationsToReview ?? 0, title: ui("notification_applications", "Partner applications"), detail: ui("notification_applications_detail", "Maker applications awaiting review."), section: "maker-applications" },
		{ id: "suppliers", count: notificationCounts?.newSuppliers ?? 0, title: ui("notification_suppliers", "New suppliers"), detail: ui("notification_suppliers_detail", "Non-demo supplier records added in the last 7 days."), section: "suppliers" },
		{ id: "customers", count: notificationCounts?.newCustomers ?? 0, title: ui("notification_customers", "New customer accounts"), detail: ui("notification_recent_detail", "Added in the last 7 days."), section: "customers" },
		{ id: "reservations", count: notificationCounts?.newReservations ?? 0, title: ui("notification_reservations", "New reservations"), detail: ui("notification_recent_detail", "Added in the last 7 days."), section: "reservations" },
		{ id: "interests", count: notificationCounts?.newInterests ?? 0, title: ui("notification_interests", "New shipping interests"), detail: ui("notification_recent_detail", "Added in the last 7 days."), section: "reservations" },
		{ id: "waitlist", count: notificationCounts?.newWaitlistSignups ?? 0, title: ui("notification_waitlist", "New availability sign-ups"), detail: ui("notification_recent_detail", "Added in the last 7 days."), section: "waitlist" },
	];
	const notificationItems = allNotificationItems.filter((item) => item.count > 0);

	return <main className={`ad-layout ${sidebarCollapsed ? "ad-layout--collapsed" : ""} ${mobileNavigationOpen ? "ad-layout--mobile-open" : ""}`}>
		<aside className="ad-sidebar" id="admin-sidebar" aria-label={ui("marketplace", "Marketplace")}>
			<div className="ad-sidebar-head">
				<Link className="ad-brand" href="/" aria-label={ui("home", "Ponyo home")}><Image src="/ponyo-jellyfish.png" alt="" width={38} height={38} /><span>PONYO<small>{ui("admin_studio", "ADMIN STUDIO")}</small></span></Link>
				<button className="ad-sidebar-toggle" type="button" onClick={() => setSidebarCollapsed((collapsed) => !collapsed)} aria-expanded={!sidebarCollapsed} aria-controls="admin-navigation" aria-label={sidebarCollapsed ? ui("expand_sidebar", "Expand sidebar") : ui("collapse_sidebar", "Collapse sidebar")}>{sidebarCollapsed ? "»" : "«"}</button>
				<button className="ad-mobile-sidebar-close" type="button" onClick={closeMobileNavigation} aria-label={ui("collapse_sidebar", "Close navigation")}>×</button>
			</div>
			<div className="ad-sidebar-rule" /><p className="ad-sidebar-label">{ui("marketplace", "MARKETPLACE")}</p>
			<nav className="ad-nav" id="admin-navigation" ref={mobileNavigationRef} aria-label={ui("marketplace", "Marketplace")}>{navigation.map((item) => <button key={item.id} className={`ad-nav-item ${section === item.id ? "is-active" : ""}`} type="button" onClick={() => navigateSection(item.id)} aria-label={sidebarCollapsed ? ui(item.labelKey, item.label) : undefined} aria-current={section === item.id ? "page" : undefined}><span>{item.icon}</span><span className="ad-nav-copy"><strong>{ui(item.labelKey, item.label)}</strong><small>{ui(item.hintKey, item.hint)}</small></span></button>)}</nav>
			<div className="ad-sidebar-note"><span>✦</span><strong>{ui("sidebar_tagline", "Thoughtfully found. Ready to be loved.")}</strong><small>{ui("sidebar_note", "The little details make the whole marketplace.")}</small></div>
			<div className="ad-account"><span className="ad-avatar">{admin.firstName.slice(0, 1).toUpperCase() || "A"}</span><div><strong>{admin.firstName} {admin.lastName}</strong><small>{admin.email}</small></div><button type="button" onClick={() => void logout()} disabled={busyId === "logout"} aria-label={ui("sign_out", "Sign out")}>↗</button></div>
		</aside>
		<button className="ad-mobile-backdrop" type="button" onClick={closeMobileNavigation} aria-label={ui("collapse_sidebar", "Close navigation")} aria-hidden={!mobileNavigationOpen} tabIndex={mobileNavigationOpen ? 0 : -1} />
		<section className="ad-main"><header className="ad-topbar"><div className="ad-topbar-copy"><div className="ad-topbar-kicker"><span className="ad-eyebrow">{ui("management", "PONYO MARKETPLACE MANAGEMENT")}</span><button ref={mobileNavigationTriggerRef} className="ad-mobile-menu-toggle" type="button" onClick={() => setMobileNavigationOpen(true)} aria-expanded={mobileNavigationOpen} aria-controls="admin-sidebar" aria-label={ui("expand_sidebar", "Open navigation")}>☰ <span>{ui("marketplace", "Marketplace")}</span></button></div><h1>{section === "dashboard" ? ui(dashboardGreeting, greetingFallbacks[dashboardGreeting], { name: admin.firstName || ui("admin_fallback", "Admin") }) : ui(navigation.find((item) => item.id === section)?.labelKey ?? "dashboard", navigation.find((item) => item.id === section)?.label ?? "Dashboard")}<span> ✦</span></h1><p>{ui(navigation.find((item) => item.id === section)?.hintKey ?? "dashboard_hint", navigation.find((item) => item.id === section)?.hint ?? "Marketplace overview")} · {ui("dashboard_subtitle", "One calm view of the moving parts.")}</p></div><div className="ad-topbar-actions"><AdminLanguageSelect language={language} setLanguage={setLanguage} label={ui("language", "Language")} showLiveStatus /><button className="ad-refresh" type="button" onClick={() => void refreshAll()} disabled={refreshing}>{refreshing ? ui("refreshing", "Refreshing…") : `↻ ${ui("refresh", "Refresh")}`}</button></div></header>
			{notice && <div className="ad-alert ad-alert--success" role="status">{notice}<button type="button" onClick={() => setNotice("")} aria-label={ui("dismiss", "Dismiss")}>×</button></div>}{error && <div className="ad-alert ad-alert--error" role="alert">{error}<button type="button" onClick={() => setError("")} aria-label={ui("dismiss", "Dismiss")}>×</button></div>}
			{section === "dashboard" && <>
				<div className="ad-metrics">{cards.map(([label, value, note, tone]) => <article className={`ad-metric ad-metric--${tone}`} key={label}><small>{label}</small><strong>{value}</strong><span>{note}</span></article>)}</div>
				<section className="ad-panel ad-notification-panel" aria-live="polite">
					<div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("notifications_eyebrow", "LIVE OPERATIONS")}</span><h2>{ui("notifications_title", "Needs attention")}</h2><p>{ui("notifications_freshness", "New activity from the last 7 days, plus anything still awaiting action.")}</p></div><span className="ad-count-pill">{notificationItems.length}</span></div>
					{notificationItems.length ? <div className="ad-notification-list">{notificationItems.map((item) => <button type="button" className="ad-notification-item" key={item.id} onClick={() => navigateSection(item.section)} aria-label={`${item.title}: ${item.count}`}>
						<span className="ad-notification-mark" aria-hidden="true">✦</span><span className="ad-notification-copy"><strong>{item.title}</strong><small>{item.detail}</small></span><b>{item.count}</b><span className="ad-notification-arrow" aria-hidden="true">↗</span>
					</button>)}</div> : <div className="ad-empty">{ui("notifications_empty", "All caught up. There’s nothing new to review right now.")}</div>}
				</section>
				<div className="ad-dashboard-grid"><section className="ad-panel"><div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("recent_activity", "RECENT ACTIVITY")}</span><h2>{ui("latest_orders", "Latest orders")}</h2></div><button type="button" onClick={() => navigateSection("orders")}>{ui("view_all", "View all")} ↗</button></div><div className="ad-table-wrap"><table className="ad-table"><thead><tr><th>{ui("table_order", "ORDER")}</th><th>{ui("table_customer", "CUSTOMER")}</th><th>{ui("table_status", "STATUS")}</th><th>{ui("table_total", "TOTAL")}</th></tr></thead><tbody>{dashboard?.recentOrders.map((order) => <tr key={order.id} onClick={() => { setSelectedOrderId(order.id); setOrderDetail(null); navigateSection("orders"); }}><td><strong>{order.orderNumber}</strong><small>{date(order.createdAt)}</small></td><td>{order.customerEmail}</td><td><span className={`ad-status ad-status--${order.status}`}>{order.status.replaceAll("_", " ")}</span></td><td>{amount(order.totalAmount, order.currency, formatPrice)}</td></tr>)}</tbody></table>{!dashboard?.recentOrders.length && <div className="ad-empty">{ui("no_orders", "No orders yet.")}</div>}</div></section>
					<section className="ad-panel"><div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("partner_pulse", "PONYO PARTNERS")}</span><h2>{ui("supplier_pulse", "Supplier pulse")}</h2></div><button type="button" onClick={() => setSection("suppliers")}>{ui("suppliers", "Suppliers")} ↗</button></div><div className="ad-supplier-list">{dashboard?.suppliers.map((supplier) => <div className="ad-supplier-row" key={supplier.id}><span className="ad-supplier-mark">✿</span><span><strong>{supplier.name}</strong><small>{supplier.code} · {ui("supplier_accounts", "{{count}} accounts", { count: supplier.accountCount })}</small></span><i className={supplier.active ? "is-live" : ""}>{supplier.active ? ui("active", "Active") : ui("paused", "Paused")}</i></div>)}</div><div className="ad-revenue-block"><small>{ui("revenue_heading", "CAPTURED LESS REFUNDS · BY CURRENCY")}</small>{dashboard?.revenueByCurrency.length ? dashboard.revenueByCurrency.map((row) => <strong key={row.currency}>{amount(row.amount, row.currency, formatPrice)}</strong>) : <strong>{ui("no_captured_revenue", "No captured revenue yet")}</strong>}<span>{ui("currency_totals_note", "Currency totals stay separate; no implicit FX conversion.")}</span></div></section>
				</div>
				<section className="ad-panel ad-pending-panel"><div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("curated_by_ponyo", "CURATED BY PONYO")}</span><h2>{ui("unpublished_catalog", "Unpublished catalog")}</h2></div><button type="button" onClick={() => navigateSection("products")}>{ui("open_catalog", "Open catalog")} ↗</button></div><div className="ad-pending-list">{dashboard?.unpublishedProducts.map((product) => <article key={product.id}><Image src={product.image} alt="" width={54} height={54} /><span><strong>{product.name}</strong><small>{product.sku} · {ui("variants", "{{count}} variants", { count: product.variantCount })}</small></span><button type="button" disabled={busyId === product.id} onClick={() => void togglePublication(product)}>{busyId === product.id ? ui("saving", "Saving…") : ui("publish_listing", "Publish listing")}</button></article>)}{!dashboard?.unpublishedProducts.length && <div className="ad-empty">{ui("no_unpublished", "No unpublished products in the catalog.")}</div>}</div></section>
			</>}
			{section === "analytics" && <>
				<div className="ad-toolbar ad-analytics-toolbar">
					<label htmlFor="admin-analytics-range">{ui("analytics_range", "Date range")}
						<PonyoSelect
							id="admin-analytics-range"
							value={analyticsRange}
							onChange={(value) => {
							const range = value as AdminAnalytics["period"]["range"];
							setAnalyticsRange(range);
							void loadAnalytics(range);
						}}
							label={ui("analytics_range", "Date range")}
							compact
							options={[
								{ value: "7d", label: ui("analytics_7d", "Last 7 days") },
								{ value: "30d", label: ui("analytics_30d", "Last 30 days") },
								{ value: "90d", label: ui("analytics_90d", "Last 90 days") },
								{ value: "all", label: ui("analytics_all", "All time") },
							]}
						/>
					</label>
					<span>{ui("analytics_currency_note", "Currencies are shown separately; no exchange-rate conversion is applied.")}</span>
				</div>
				{analytics && <>
					<div className="ad-metrics ad-analytics-metrics">
						<article className="ad-metric ad-metric--peach"><small>{ui("analytics_orders", "ORDERS")}</small><strong>{analytics.summary.orders}</strong><span>{ui("analytics_paid_orders", "{{count}} paid", { count: analytics.summary.paidOrders })}</span></article>
						<article className="ad-metric ad-metric--mint"><small>{ui("analytics_reservations", "RESERVATIONS")}</small><strong>{analytics.summary.reservations}</strong><span>{ui("analytics_reservation_interest", "{{count}} interest requests", { count: analytics.summary.interests })}</span></article>
						<article className="ad-metric ad-metric--lilac"><small>{ui("analytics_customers", "NEW CUSTOMERS")}</small><strong>{analytics.summary.newCustomers}</strong><span>{ui("analytics_period_hint", "In the selected period")}</span></article>
						{analytics.summary.revenueByCurrency.map((row) => <article className="ad-metric ad-metric--blue" key={row.currency}><small>{ui("analytics_net_revenue", "NET REVENUE · {{currency}}", { currency: row.currency })}</small><strong>{amount(row.netAmount, row.currency, formatPrice)}</strong><span>{ui("analytics_refunds", "Refunds {{amount}}", { amount: amount(row.refundedAmount, row.currency, formatPrice) })}</span></article>)}
					</div>
					<div className="ad-dashboard-grid ad-analytics-grid">
						<section className="ad-panel">
							<div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("analytics_activity_eyebrow", "MARKETPLACE ACTIVITY")}</span><h2>{ui("analytics_activity_title", "Demand & customer trend")}</h2><p>{ui("analytics_activity_note", "Compare orders, reservations, interest requests, and new customers across the selected period.")}</p></div></div>
							<AnalyticsTrendChart series={analyticsTrendSeries} labels={{
								orders: ui("analytics_orders", "Orders"),
								reservations: ui("analytics_reservations", "Reservations"),
								interests: ui("analytics_interests", "Interests"),
								newCustomers: ui("analytics_customers", "New customers"),
							}} />
						</section>
						<section className="ad-panel">
							<div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("analytics_top_products_eyebrow", "PRODUCT MOMENTUM")}</span><h2>{ui("analytics_top_products", "Top products by captured units")}</h2><p>{ui("analytics_item_sales_note", "Item sales are after line discounts; order-level refunds, shipping, and tax are not allocated to products.")}</p></div></div>
							<div className="ad-analytics-ranking">{analytics.topProducts.map((product, index) => <div key={product.productId}><span>{index + 1}</span><strong>{product.name}</strong><span className="ad-ranking-details"><b>{ui("analytics_units", "{{count}} units", { count: product.unitsSold })}</b><small>{ui("analytics_item_sales", "Item sales")} · {product.salesByCurrency.map((row) => amount(row.amount, row.currency, formatPrice)).join(" / ")}</small></span></div>)}{!analytics.topProducts.length && <div className="ad-empty">{ui("analytics_no_products", "No paid product orders in this range.")}</div>}</div>
						</section>
						<section className="ad-panel">
							<div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("analytics_maker_eyebrow", "CONFIRMED MAKER PROFILES")}</span><h2>{ui("analytics_makers", "Maker performance")}</h2><p>{ui("analytics_maker_note", "Only sales linked to a confirmed, non-demo maker profile are included. Item sales exclude order-level refunds.")}</p></div></div>
							<div className="ad-analytics-ranking">{analytics.makerPerformance.map((maker, index) => <div key={maker.makerId}><span>{index + 1}</span><strong>{maker.name}</strong><span className="ad-ranking-details"><b>{ui("analytics_maker_summary", "{{products}} products · {{units}} units", { products: maker.productCount, units: maker.unitsSold })}</b><small>{ui("analytics_item_sales", "Item sales")} · {maker.salesByCurrency.map((row) => amount(row.amount, row.currency, formatPrice)).join(" / ")}</small></span></div>)}{!analytics.makerPerformance.length && <div className="ad-empty">{ui("analytics_no_makers", "No paid sales are linked to confirmed maker profiles in this range.")}</div>}</div>
						</section>
					</div>
					<section className="ad-panel ad-analytics-revenue-panel">
						<div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("analytics_revenue_eyebrow", "REVENUE & REFUNDS")}</span><h2>{ui("analytics_revenue_title", "Captured revenue by currency")}</h2><p>{ui("analytics_revenue_note", "Each chart uses its own currency scale. Refunds are subtracted from captured payments.")}</p></div></div>
						<div className="ad-analytics-revenue-grid">{analytics.summary.revenueByCurrency.map((row) => <article className="ad-analytics-currency" key={row.currency}>
							<header><strong>{row.currency}</strong><span>{ui("analytics_net_revenue", "Net revenue · {{currency}}", { currency: row.currency })} <b>{amount(row.netAmount, row.currency, formatPrice)}</b></span></header>
							<div className="ad-analytics-currency-totals"><span>{ui("analytics_captured", "Captured")} {amount(row.capturedAmount, row.currency, formatPrice)}</span><span>{ui("analytics_refunds", "Refunds")} {amount(row.refundedAmount, row.currency, formatPrice)}</span></div>
							<RevenueChart currency={row.currency} data={revenueChartRows(analytics, analyticsTrendSeries, row.currency)} formatPrice={formatPrice} />
						</article>)}
						{!analytics.summary.revenueByCurrency.length && <div className="ad-empty">{ui("analytics_no_revenue", "No captured revenue in this date range.")}</div>}</div>
					</section>
					<section className="ad-panel ad-analytics-revenue-panel">
						<div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("analytics_country_revenue_eyebrow", "SHIPPING DESTINATION")}</span><h2>{ui("analytics_country_revenue", "Captured revenue by country")}</h2><p>{ui("analytics_country_revenue_note", "Orders are grouped by shipping country. Each chart keeps currencies separate.")}</p></div></div>
						<div className="ad-analytics-revenue-grid">{analytics.summary.revenueByCurrency.map((row) => <article className="ad-analytics-currency" key={row.currency}>
							<header><strong>{row.currency}</strong><span>{ui("analytics_country_currency_note", "Net captured · orders by country")}</span></header>
							<CountryRevenueChart countrySales={analytics.countrySales} currency={row.currency} formatPrice={formatPrice} />
							<div className="ad-analytics-country-list">{analytics.countrySales.map((country) => {
								const revenue = country.revenueByCurrency.find((entry) => entry.currency === row.currency);
								return <div key={country.country}><strong>{country.country === "OTHER" ? ui("analytics_unknown_country", "Other / unknown") : regionName(country.country, language, country.country)}</strong><span>{ui("analytics_country_orders", "{{count}} orders", { count: country.orders })}</span><b>{amount(revenue?.netAmount ?? 0, row.currency, formatPrice)}</b></div>;
							})}</div>
						</article>)}
						{!analytics.summary.revenueByCurrency.length && <div className="ad-empty">{ui("analytics_no_revenue", "No captured revenue in this date range.")}</div>}</div>
					</section>
					<div className="ad-dashboard-grid ad-analytics-grid">
						<section className="ad-panel"><div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("analytics_country_eyebrow", "CUSTOMER DEMAND")}</span><h2>{ui("analytics_reservations_by_country", "Reservations by country")}</h2></div></div><div className="ad-analytics-ranking">{analytics.reservationsByCountry.map((row, index) => <div key={row.country}><span>{index + 1}</span><strong>{regionName(row.country, language, row.country)}</strong><b>{ui("analytics_requests", "{{count}} requests", { count: row.count })}</b></div>)}{!analytics.reservationsByCountry.length && <div className="ad-empty">{ui("analytics_no_country_data", "No country data in this range.")}</div>}</div></section>
						<section className="ad-panel"><div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("analytics_interests_by_country_eyebrow", "EARLY INTEREST")}</span><h2>{ui("analytics_interests_by_country", "Interest requests by country")}</h2></div></div><div className="ad-analytics-ranking">{analytics.interestsByCountry.map((row, index) => <div key={row.country}><span>{index + 1}</span><strong>{regionName(row.country, language, row.country)}</strong><b>{ui("analytics_requests", "{{count}} requests", { count: row.count })}</b></div>)}{!analytics.interestsByCountry.length && <div className="ad-empty">{ui("analytics_no_country_data", "No country data in this range.")}</div>}</div></section>
					</div>
				</>}
			</>}
			{section === "orders" && <><div className="ad-toolbar"><label className="ad-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { setTablePaging((current) => ({ ...current, orders: { ...current.orders, page: 0 } })); void loadSection("orders", query, 0); } }} placeholder="Order number or customer email" /></label><button type="button" onClick={() => { setTablePaging((current) => ({ ...current, orders: { ...current.orders, page: 0 } })); void loadSection("orders", query, 0); }}>Search orders</button><span>{orders.total} orders</span></div><section className={`ad-panel ad-collapsible-table ${collapsedTables.orders ? "is-collapsed" : ""}`}><div className="ad-panel-heading"><div><span className="ad-eyebrow">CUSTOMER ORDERS</span><h2>Orders</h2></div><span className="ad-count-pill">{orders.total} orders</span><AdminTableCollapseButton collapsed={collapsedTables.orders} onClick={() => toggleTableCollapsed("orders")} t={ui} /></div><div className="ad-table-wrap"><table className="ad-table"><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>PAYMENT</th><th>FULFILLMENT</th><th>SUPPLIER</th><th>TOTAL</th></tr></thead><tbody>{orders.items.map((order) => <tr key={order.id} className={selectedOrderId === order.id ? "is-selected" : ""} onClick={() => { setSelectedOrderId(order.id); setOrderDetail(null); }}><td><strong>{order.orderNumber}</strong><small>{date(order.createdAt)}</small></td><td>{order.customerEmail}</td><td><span className="ad-status">{order.paymentStatus}</span></td><td>{order.fulfillmentStatus.replaceAll("_", " ")}</td><td>{order.supplierFulfillmentStatus.replaceAll("_", " ")}</td><td>{amount(order.totalAmount, order.currency, formatPrice)}</td></tr>)}</tbody></table></div><AdminTablePagination page={tablePaging.orders.page} pageSize={tablePaging.orders.pageSize} total={orders.total} onPageChange={(page) => changeTablePage("orders", page)} onPageSizeChange={(pageSize) => changeTablePageSize("orders", pageSize)} t={ui} /></section>{orderDetail && <section className="ad-panel ad-order-detail"><div className="ad-panel-heading"><div><span className="ad-eyebrow">ORDER DETAIL · {orderDetail.paymentStatus}</span><h2>{orderDetail.orderNumber}</h2><p>{orderDetail.customerEmail} · {orderDetail.fulfillmentStatus.replaceAll("_", " ")}</p></div><button type="button" onClick={() => { setOrderDetail(null); setSelectedOrderId(""); }}>Close</button></div><div className="ad-order-facts"><span>Subtotal <strong>{amount(orderDetail.subtotalAmount, orderDetail.currency, formatPrice)}</strong></span><span>Discount <strong>{amount(orderDetail.discountAmount, orderDetail.currency, formatPrice)}</strong></span><span>Shipping <strong>{amount(orderDetail.shippingAmount, orderDetail.currency, formatPrice)}</strong></span><span>Captured <strong>{amount(orderDetail.capturedAmount, orderDetail.currency, formatPrice)}</strong></span><span>Refunded <strong>{amount(orderDetail.refundedAmount, orderDetail.currency, formatPrice)}</strong></span><span>Total <strong>{amount(orderDetail.totalAmount, orderDetail.currency, formatPrice)}</strong></span></div><div className="ad-detail-columns"><section><h3>Customer order lines</h3>{orderDetail.items.map((line) => <article key={line.id}><span><strong>{line.name}</strong><small>Qty {line.quantity} · {line.supplierOfferId ? "Supplier linked" : "Legacy / not routed"}</small></span><b>{amount(line.unitPrice * line.quantity, line.currency, formatPrice)}</b></article>)}</section><section><h3>Supplier purchase orders</h3>{orderDetail.supplierFulfillments.map((po) => <article key={po.purchaseOrderId}><span><strong>{po.purchaseOrderNumber} · {po.supplier}</strong><small>{po.status.replaceAll("_", " ")} {po.supplierOrderId ? `· Ref ${po.supplierOrderId}` : ""}</small></span><small>{po.items.length} lines</small></article>)}{orderDetail.paymentStatus === "paid" && <button className="ad-row-action" type="button" disabled={busyId === orderDetail.id} onClick={() => { const row = orders.items.find((item) => item.id === orderDetail.id); if (row) void planSupplierOrders(row); }}>{busyId === orderDetail.id ? "Planning…" : "Plan / refresh supplier routing"}</button>}</section><section><h3>Shipments</h3>{orderDetail.shipments.map((shipment) => <article key={shipment.id}><span><strong>{shipment.number} · {shipment.carrier}</strong><small>{shipment.status.replaceAll("_", " ")} · {shipment.trackingNumber}</small></span>{shipment.trackingUrl && <a href={shipment.trackingUrl} target="_blank" rel="noreferrer">Track ↗</a>}</article>)}{!orderDetail.shipments.length && <p className="ad-detail-empty">No shipment records yet.</p>}</section></div></section>}</>}
			{section === "products" && <aside className="ad-product-intake-note" role="note"><strong>{ui("catalog_intake_title", "Supplier product review")}</strong><p>{ui("catalog_intake_note", "Review supplier-submitted drafts here. Approval creates an unpublished catalog product; publish it separately after checking the listing and translations.")}</p></aside>}
			{section === "products" && <section className="ad-panel ad-submission-review">
				<div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("supplier_product_intake", "SUPPLIER PRODUCT INTAKE")}</span><h2>{ui("product_submissions", "Product submissions")}</h2><p>{ui("product_submissions_note", "New products remain hidden until an admin reviews and publishes them.")}</p></div><span className="ad-count-pill">{productSubmissions.filter((submission) => submission.status === "submitted").length} {ui("awaiting_review", "awaiting review")}</span></div>
				{productSubmissions.length ? <div className="ad-submission-grid">{productSubmissions.map((submission) => <article className="ad-submission-card" key={submission.id}>
					<div className="ad-submission-images">{submission.images.map((image, index) => <Image key={`${submission.id}-${index}`} src={image} alt={`${submission.name} product ${index + 1}`} width={100} height={100} unoptimized />)}</div>
					<div className="ad-panel-heading"><div><span className="ad-eyebrow">{submission.supplierName} · {submission.brandName}</span><h3>{submission.name}</h3><p>{submission.categoryName} · Submitted {date(submission.submittedAt)}</p></div><span className={`ad-status ad-status--${submission.status === "published" ? "published" : submission.status === "submitted" ? "pending" : "manual_review"}`}>{submission.status === "approved" ? "editing" : submission.status.replaceAll("_", " ")}</span></div>
					<p>{submission.description}</p>
					<p><strong>Materials:</strong> {submission.materials} · <strong>MOQ:</strong> {submission.minimumOrderQuantity} · <strong>Lead time:</strong> {submission.leadTimeDays} days · <strong>Capacity:</strong> {submission.productionCapacity}</p>
					<p><strong>Wholesale cost:</strong> {amount(submission.costAmount, submission.currency, formatPrice)} · <strong>Admin-controlled retail:</strong> {amount(submission.retailPriceAmount, submission.currency, formatPrice)}</p>
					{submission.reviewNote && <p><strong>Review note:</strong> {submission.reviewNote}</p>}
					<div className="ad-row-actions">
						{submission.status === "submitted" && <>
							<button className="ad-row-action" type="button" disabled={busyId === submission.id} onClick={() => void decideProductSubmission(submission, "approve")}>{ui("approve_into_editing", "Approve into editing")}</button>
							<button className="ad-row-action" type="button" disabled={busyId === submission.id} onClick={() => void decideProductSubmission(submission, "reject")}>{ui("reject_submission", "Reject")}</button>
						</>}
						{submission.status === "approved" && <span>{ui("editing_draft_note", "Editing draft · hidden from the storefront until you publish.")}</span>}
						{submission.status === "published" && <span>{ui("published_checkout_separate", "Published; checkout can be enabled separately from the catalog.")}</span>}
					</div>
					{submission.status === "approved" && submission.productId && <SupplierProductDraftEditor
						submission={submission}
						categories={productCategories}
						busy={busyId === submission.id}
						onSaved={() => loadSection("products")}
						onPublish={() => publishApprovedSubmission(submission)}
					/>}
				</article>)}</div> : <div className="ad-empty">{ui("no_supplier_drafts", "No supplier product drafts are waiting.")}</div>}
			</section>}
			{section === "products" && <ProductVariantGroupManager onGrouped={() => void loadSection("products")} t={ui} />}
			{section === "products" && <><div className="ad-toolbar ad-catalog-toolbar"><label className="ad-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { setTablePaging((current) => ({ ...current, products: { ...current.products, page: 0 } })); void loadSection("products", query, 0); } }} placeholder="Product name, SKU or slug" /></label><PonyoSelect value={publishedFilter} onChange={(value) => setPublishedFilter(value as typeof publishedFilter)} label="Product publication status" compact options={[{ value: "all", label: "All products" }, { value: "pending", label: "Unpublished" }, { value: "published", label: "Published" }]} /><button type="button" onClick={() => { setTablePaging((current) => ({ ...current, products: { ...current.products, page: 0 } })); void loadSection("products", query, 0); }}>Search catalog</button><span>{products.total} products</span></div>			<section className={`ad-panel ad-catalog-table ad-collapsible-table ${collapsedTables.products ? "is-collapsed" : ""}`}><div className="ad-panel-heading"><div><span className="ad-eyebrow">CATALOG</span><h2>Products</h2></div><span className="ad-count-pill">{products.total} products</span><AdminTableCollapseButton collapsed={collapsedTables.products} onClick={() => toggleTableCollapsed("products")} t={ui} /></div><div className="ad-table-wrap"><table className="ad-table"><thead><tr><th>PRODUCT</th><th>BRAND / CATEGORY</th><th>VARIANTS</th><th>STOCK</th><th>PRICE</th><th>STATUS</th><th>ACTION / SHIPPING</th></tr></thead><tbody>{productView.map((product) => <tr key={product.id}><td><div className="ad-product-cell"><Image src={product.image} alt="" width={48} height={48} /><span><strong>{product.name}</strong><small>{product.sku}</small></span></div></td><td>{product.brandName}<small>{product.categoryName}</small><ProductCategoryEditor product={product} categories={productCategories} onSaved={(updated) => setProducts((current) => ({ ...current, items: current.items.map((item) => item.id === updated.id ? updated : item) }))} /></td>			<td>{product.variantCount}{product.catalogMemberCount > 1 && <small>{ui("catalog_grouped_listings", "{{count}} grouped listings", { count: product.catalogMemberCount })}</small>}</td><td>{product.stockQuantity}</td><td>{amount(product.priceAmount, product.currency, formatPrice)}</td><td><span className={`ad-status ${product.published ? product.checkoutEnabled ? "ad-status--published" : "ad-status--pending" : "ad-status--pending"}`}>{product.published ? product.checkoutEnabled ? "Published · checkout on" : "Published preview" : "Unpublished"}</span></td><td><button className="ad-row-action" type="button" disabled={busyId === product.id} onClick={() => void togglePublication(product)}>{product.published ? "Unpublish" : "Publish"}</button>{product.published && <button className="ad-row-action" type="button" disabled={busyId === product.id} onClick={() => void toggleProductCheckout(product)}>{product.checkoutEnabled ? "Disable checkout" : "Enable checkout"}</button>}<ProductProofEditor product={product} /></td></tr>)}</tbody></table></div><AdminTablePagination page={tablePaging.products.page} pageSize={tablePaging.products.pageSize} total={products.total} onPageChange={(page) => changeTablePage("products", page)} onPageSizeChange={(pageSize) => changeTablePageSize("products", pageSize)} t={ui} /></section></>}
			{section === "reservations" && (
				<>
					<div className="ad-report-tabs" role="tablist" aria-label={ui("reservation_reports", "Reservation reports")}>
						<button id="reservation-report-tab" type="button" role="tab" aria-selected={reservationTab === "reservations"} aria-controls="reservation-report-panel reservation-details-panel" className={reservationTab === "reservations" ? "is-active" : ""} onClick={() => setReservationTab("reservations")}>
							{ui("reservation_tab", "Reservations")} <span>{reservationProducts.reduce((total, product) => total + (product.reservationCount ?? 0), 0)}</span>
						</button>
						<button id="interest-report-tab" type="button" role="tab" aria-selected={reservationTab === "interests"} aria-controls="interest-report-panel" className={reservationTab === "interests" ? "is-active" : ""} onClick={() => setReservationTab("interests")}>
							{ui("interest_tab", "Interests")} <span>{interestProducts.reduce((total, product) => total + (product.interestCount ?? 0), 0)}</span>
						</button>
					</div>
					{reservationTab === "reservations" && <div id="reservation-report-panel" role="tabpanel" aria-labelledby="reservation-report-tab">
					<section className={`ad-panel ad-collapsible-table ${collapsedTables.reservations ? "is-collapsed" : ""}`}>
						<div className="ad-panel-heading">
							<div><span className="ad-eyebrow">RESERVE A SPOT · NO PAYMENT</span><h2>Reservations</h2><p>Each row is one product; its country counts are shown beside that product. Manage destinations in Products.</p></div>
							<span className="ad-count-pill">{reservationProducts.reduce((total, product) => total + (product.reservationCount ?? 0), 0)} reservations</span>
							<AdminTableCollapseButton collapsed={collapsedTables.reservations} onClick={() => toggleTableCollapsed("reservations")} t={ui} />
						</div>
						<AdminDemandReportFilters filters={reservationReportFilters} countries={reservationCountryTotals.map((entry) => entry.country)} language={language} onChange={(filters) => changeDemandFilters("reservations", filters)} t={ui} />
						<div className="ad-table-wrap">
							<table className="ad-table"><thead><tr><th>PRODUCT</th><th>RESERVED</th><th>BY COUNTRY</th><th>STATUS</th><th>SETTINGS</th></tr></thead>
								<tbody>{visibleRows(reservationReportProducts, "reservations").map((product) => <tr key={product.id}>
									<td><div className="ad-product-cell"><Image src={product.image} alt="" width={48} height={48} /><span><strong>{product.name}</strong><small>{product.sku}</small></span></div></td>
									<td><strong>{product.reservationCount ?? 0}</strong>{product.reservationTarget ? ` / ${product.reservationTarget}` : " · no target"}</td>
									<td className="ad-reservation-country-list">{product.reservationsByCountry?.length ? product.reservationsByCountry.map((entry) => <span key={entry.country}>{regionName(entry.country, language, entry.country)}: <strong>{entry.count}</strong></span>) : <small>No reservations yet</small>}</td>
									<td>
										<span className={`ad-status ${product.reservationsOpen ? "ad-status--published" : "ad-status--pending"}`}>{product.reservationsOpen ? "Open" : "Closed"}</span>
										{product.reservationMinimumReachedAt && <small>{t("admin.reservations.minimum_reached", "Minimum reached — review production")}</small>}
									</td>
									<td><ReservationSettingsEditor product={product} /></td>
								</tr>)}</tbody>
							</table>
							{!reservationReportProducts.length && <div className="ad-empty">{reservationProducts.length ? ui("demand_no_matches", "No products match these filters.") : "No products are available for reservation setup."}</div>}
						</div>
						<AdminTablePagination page={tablePaging.reservations.page} pageSize={tablePaging.reservations.pageSize} total={reservationReportProducts.length} onPageChange={(page) => changeTablePage("reservations", page)} onPageSizeChange={(pageSize) => changeTablePageSize("reservations", pageSize)} t={ui} />
					</section>
					</div>}
					{reservationTab === "interests" && <div id="interest-report-panel" role="tabpanel" aria-labelledby="interest-report-tab">
					<section className={`ad-panel ad-collapsible-table ${collapsedTables.interests ? "is-collapsed" : ""}`}>
						<div className="ad-panel-heading">
							<div><span className="ad-eyebrow">UNSHIPPED DEMAND</span><h2>Interests (separate from reservations)</h2><p>Each row is one product; country counts stay with that product. Interest requests never create a reservation.</p></div>
							<span className="ad-count-pill">{interestProducts.reduce((total, product) => total + (product.interestCount ?? 0), 0)} interests</span>
							<AdminTableCollapseButton collapsed={collapsedTables.interests} onClick={() => toggleTableCollapsed("interests")} t={ui} />
						</div>
						<AdminDemandReportFilters filters={interestReportFilters} countries={interestCountries} language={language} onChange={(filters) => changeDemandFilters("interests", filters)} t={ui} />
						<div className="ad-table-wrap">
							<table className="ad-table"><thead><tr><th>PRODUCT</th><th>INTEREST</th><th>BY COUNTRY</th></tr></thead>
								<tbody>{visibleRows(interestReportProducts, "interests").map((product) => <tr key={product.id}>
									<td><div className="ad-product-cell"><Image src={product.image} alt="" width={48} height={48} /><span><strong>{product.name}</strong><small>{product.sku}</small></span></div></td>
									<td><strong>{product.interestCount ?? 0}</strong></td>
									<td className="ad-reservation-country-list">{product.interestsByCountry?.length ? product.interestsByCountry.map((entry) => <span key={entry.country}>{regionName(entry.country, language, entry.country)}: <strong>{entry.count}</strong></span>) : <small>No interests yet</small>}</td>
								</tr>)}</tbody>
							</table>
							{!interestReportProducts.length && <div className="ad-empty">{interestProducts.length ? ui("demand_no_matches", "No products match these filters.") : ui("no_interests", "No interest requests yet.")}</div>}
						</div>
						<AdminTablePagination page={tablePaging.interests.page} pageSize={tablePaging.interests.pageSize} total={interestReportProducts.length} onPageChange={(page) => changeTablePage("interests", page)} onPageSizeChange={(pageSize) => changeTablePageSize("interests", pageSize)} t={ui} />
					</section>
					</div>}
					{reservationTab === "reservations" && <div id="reservation-details-panel" role="tabpanel" aria-labelledby="reservation-report-tab">
					<section className={`ad-panel ad-reservation-entries-panel ad-collapsible-table ${collapsedTables["reservation-entries"] ? "is-collapsed" : ""}`}>
						<div className="ad-panel-heading">
							<div><span className="ad-eyebrow">ADMIN-ONLY DETAILS · RESERVATIONS</span><h2>{t("admin.reservations.entries_title", "Individual reservations")}</h2><p>{t("admin.reservations.entries_note", "Reservation emails are visible only to signed-in admins and are included in filtered exports.")}</p></div>
							<span className="ad-count-pill">{reservationEntries.total} {t("admin.reservations.entries_count", "records")}</span>
							<AdminTableCollapseButton collapsed={collapsedTables["reservation-entries"]} onClick={() => toggleTableCollapsed("reservation-entries")} t={ui} />
						</div>
						<form className="ad-toolbar ad-reservation-entry-filters" onSubmit={(event) => { event.preventDefault(); void loadReservationEntries(0, reservationFilters); }}>
							<label htmlFor="admin-reservation-product"><span>{t("admin.reservations.filter_product", "Product")}</span><PonyoSelect
								id="admin-reservation-product"
								value={reservationFilters.productId}
								onChange={(productId) => setReservationFilters((current) => ({ ...current, productId }))}
								label={t("admin.reservations.filter_product", "Product")}
								searchable={reservationProducts.length > 8}
								searchPlaceholder={t("general.search", "Search")}
								options={[
									{ value: "", label: t("admin.reservations.all_products", "All products") },
									...reservationProducts.map((product) => ({ value: product.id, label: product.name })),
								]}
							/>
							</label>
							<label htmlFor="admin-reservation-country"><span>{t("admin.reservations.filter_country", "Country")}</span><PonyoSelect
								id="admin-reservation-country"
								value={reservationFilters.country}
								onChange={(country) => setReservationFilters((current) => ({ ...current, country }))}
								label={t("admin.reservations.filter_country", "Country")}
								searchable={reservationCountryTotals.length > 8}
								searchPlaceholder={t("general.search", "Search")}
								options={[
									{ value: "", label: t("admin.reservations.all_countries", "All countries") },
									...reservationCountryTotals.map((entry) => ({ value: entry.country, label: regionName(entry.country, language, entry.country) })),
								]}
							/>
							</label>
							<label className="ad-search"><span>⌕</span><input value={reservationFilters.query} onChange={(event) => setReservationFilters((current) => ({ ...current, query: event.target.value }))} placeholder={t("admin.reservations.filter_search", "Search email or product")} maxLength={180} /></label>
							<button type="submit" disabled={reservationEntriesLoading}>{t("admin.reservations.apply_filters", "Apply filters")}</button>
							<button type="button" onClick={() => void exportReservationEntries()} disabled={reservationExporting || reservationEntriesLoading || reservationEntries.total === 0}>{reservationExporting ? t("admin.reservations.exporting", "Preparing Excel…") : t("admin.reservations.export", "Export filtered Excel")}</button>
						</form>
						<div className="ad-reservation-report" aria-label="Filtered reservation report summary">
							<article><small>FILTERED RESERVATIONS</small><strong>{reservationEntries.total}</strong><span>matching all applied filters</span></article>
							<article><small>ON THIS PAGE</small><strong>{reservationEntries.items.length}</strong><span>of up to {reservationEntries.limit} rows</span></article>
							<article><small>APPLIED FILTERS</small><strong>{appliedReservationFilters.productId || appliedReservationFilters.country || appliedReservationFilters.query ? "Customized" : "All reservations"}</strong><span>{[
								reservationProducts.find((product) => product.id === appliedReservationFilters.productId)?.name,
								appliedReservationFilters.country ? regionName(appliedReservationFilters.country, language, appliedReservationFilters.country) : undefined,
								appliedReservationFilters.query.trim() || undefined,
							].filter(Boolean).join(" · ") || "No filters applied"}</span></article>
						</div>
						<div className="ad-table-wrap">
							<table className="ad-table">
								<thead><tr><th>{t("admin.reservations.product", "PRODUCT")}</th><th>{t("admin.reservations.email", "EMAIL")}</th><th>{t("admin.reservations.country", "COUNTRY")}</th><th>{t("admin.reservations.created", "RESERVED AT")}</th></tr></thead>
								<tbody>{reservationEntries.items.map((entry) => <tr key={entry.id}>
									<td><strong>{entry.productName}</strong></td><td>{entry.email}</td><td>{regionName(entry.country, language, entry.country)}</td><td>{date(entry.createdAt)}</td>
								</tr>)}</tbody>
							</table>
							{reservationEntriesLoading && <div className="ad-empty" role="status">{t("admin.reservations.loading", "Loading reservations…")}</div>}
							{!reservationEntriesLoading && !reservationEntries.items.length && <div className="ad-empty">{t("admin.reservations.empty", "No reservations match these filters.")}</div>}
						</div>
						<AdminTablePagination page={tablePaging["reservation-entries"].page} pageSize={tablePaging["reservation-entries"].pageSize} total={reservationEntries.total} onPageChange={(page) => changeTablePage("reservation-entries", page)} onPageSizeChange={(pageSize) => changeTablePageSize("reservation-entries", pageSize)} t={ui} />
					</section>
					</div>}
				</>
			)}
			{section === "waitlist" && <>
				<div className="ad-toolbar">
					<label className="ad-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void loadSection("waitlist", query, 0); }} placeholder={ui("waitlist_search", "Search product or SKU")} /></label>
					<button type="button" onClick={() => void loadSection("waitlist", query, 0)}>{ui("waitlist_search_button", "Search")}</button>
					<span>{waitlistProducts.total} {ui("waitlist_products", "products")}</span>
				</div>
				<section className={`ad-panel ad-collapsible-table ${collapsedTables.waitlist ? "is-collapsed" : ""}`}>
					<div className="ad-panel-heading">
						<div><span className="ad-eyebrow">PRODUCT AVAILABILITY ALERTS</span><h2>{ui("waitlist", "Waitlist")}</h2><p>{ui("waitlist_note", "Only people who joined that product’s waitlist receive its availability email.")}</p></div>
						<span className="ad-count-pill">{waitlistProducts.total} {ui("waitlist_products", "products")}</span>
						<AdminTableCollapseButton collapsed={collapsedTables.waitlist} onClick={() => toggleTableCollapsed("waitlist")} t={ui} />
					</div>
					<div className="ad-table-wrap">
						<table className="ad-table">
							<thead><tr><th>PRODUCT</th><th>AVAILABILITY</th><th>WAITLIST STATUS</th><th>LATEST SIGN-UP</th><th>ACTIONS</th></tr></thead>
							<tbody>{waitlistProducts.items.map((product) => <tr key={product.productId}>
								<td><div className="ad-product-cell"><Image src={product.image} alt="" width={44} height={44} /><span><strong>{product.productName}</strong><small>{product.sku} · {product.entryCount} {ui("waitlist_entries", "waitlist entries")}</small></span></div></td>
								<td><span className={`ad-status ${product.available ? "ad-status--published" : "ad-status--pending"}`}>{product.available ? ui("waitlist_available", "Available") : ui("waitlist_unavailable", "Not available")}</span></td>
								<td className="ad-waitlist-counts">
									<span>{product.waitingCount} {ui("waitlist_waiting", "Waiting")}</span>
									<span>{product.queuedCount} {ui("waitlist_queued", "Queued")}</span>
									<span>{product.sentCount} {ui("waitlist_sent", "Sent")}</span>
									{product.failedCount > 0 && <span className="is-failed">{product.failedCount} {ui("waitlist_failed", "Failed")}</span>}
								</td>
								<td>{date(product.latestJoinedAt)}</td>
								<td className="ad-waitlist-actions">
									<button type="button" onClick={() => void toggleWaitlistProduct(product.productId)}>{selectedWaitlistProductId === product.productId ? ui("waitlist_hide_entries", "Hide list") : ui("waitlist_view_entries", "View list")}</button>
									{product.available && product.waitingCount > 0 && (waitlistConfirmProductId === product.productId
										? <div className="ad-waitlist-confirm">
											<span>{ui("waitlist_confirm_count", "Send to {{count}} people?", { count: product.waitingCount })}</span>
											<button type="button" onClick={() => void sendWaitlistAvailability(product)} disabled={busyId === `waitlist:${product.productId}`}>{busyId === `waitlist:${product.productId}` ? ui("waitlist_sending", "Sending…") : ui("waitlist_confirm_send", "Confirm send")}</button>
											<button type="button" onClick={() => setWaitlistConfirmProductId("")}>{ui("waitlist_cancel", "Cancel")}</button>
										</div>
										: <button type="button" onClick={() => setWaitlistConfirmProductId(product.productId)}>{ui("waitlist_send_alert", "Send availability alert")} · {product.waitingCount}</button>)}
								</td>
							</tr>)}</tbody>
						</table>
						{!waitlistProducts.items.length && <div className="ad-empty">{ui("waitlist_no_products", "No products have waitlist entries.")}</div>}
					</div>
					<AdminTablePagination page={tablePaging.waitlist.page} pageSize={tablePaging.waitlist.pageSize} total={waitlistProducts.total} onPageChange={(page) => changeTablePage("waitlist", page)} onPageSizeChange={(pageSize) => changeTablePageSize("waitlist", pageSize)} t={ui} />
				</section>
				{selectedWaitlistProductId && <section className={`ad-panel ad-collapsible-table ${collapsedTables["waitlist-entries"] ? "is-collapsed" : ""}`}>
					<div className="ad-panel-heading">
						<div><span className="ad-eyebrow">{ui("waitlist_entries", "WAITLIST ENTRIES")}</span><h2>{waitlistEntries?.productName ?? waitlistProducts.items.find((product) => product.productId === selectedWaitlistProductId)?.productName}</h2><p>{ui("waitlist_entry_note", "Email addresses are used only for this product’s availability alert.")}</p></div>
						<span className="ad-count-pill">{waitlistEntries?.total ?? 0} {ui("waitlist_entries", "entries")}</span>
						<AdminTableCollapseButton collapsed={collapsedTables["waitlist-entries"]} onClick={() => toggleTableCollapsed("waitlist-entries")} t={ui} />
					</div>
					<div className="ad-table-wrap">
						<table className="ad-table">
							<thead><tr><th>NAME</th><th>EMAIL</th><th>JOINED</th><th>NOTIFICATION STATUS</th></tr></thead>
							<tbody>{waitlistEntries?.items.map((entry) => <tr key={entry.id}>
								<td>{entry.firstName || "—"}</td><td>{entry.email}</td><td>{date(entry.createdAt)}</td>
								<td><span className={`ad-status ${entry.notificationStatus === "sent" ? "ad-status--published" : entry.notificationStatus === "failed" ? "ad-status--pending" : "ad-status--pending"}`}>
									{entry.notificationStatus === "sent" ? ui("waitlist_sent", "Sent")
										: entry.notificationStatus === "failed" ? ui("waitlist_failed", "Failed")
											: entry.notificationStatus === "not_sent" ? ui("waitlist_waiting", "Waiting")
												: ui("waitlist_queued", "Queued")}
								</span>{entry.notifiedAt && <small>{date(entry.notifiedAt)}</small>}</td>
							</tr>)}</tbody>
						</table>
						{waitlistEntriesLoading && <div className="ad-empty" role="status">{ui("waitlist_loading", "Loading entries…")}</div>}
						{!waitlistEntriesLoading && !waitlistEntries?.items.length && <div className="ad-empty">{ui("waitlist_no_entries", "No one has joined this product’s waitlist.")}</div>}
					</div>
					<AdminTablePagination page={tablePaging["waitlist-entries"].page} pageSize={tablePaging["waitlist-entries"].pageSize} total={waitlistEntries?.total ?? 0} onPageChange={(page) => changeTablePage("waitlist-entries", page)} onPageSizeChange={(pageSize) => changeTablePageSize("waitlist-entries", pageSize)} t={ui} />
				</section>}
			</>}
			{section === "email-inbox" && <section className="ad-panel ad-email-inbox">
				<div className="ad-panel-heading">
					<div><span className="ad-eyebrow">{ui("email_center_eyebrow", "CUSTOMER CARE")}</span><h2>{ui("email_center_title", "Email & messages")}</h2><p>{ui("email_center_note", "Storefront contact and maker messages, plus mail synced from your IMAP inbox.")}</p></div>
					<div className="ad-email-heading-actions">
						<span className={`ad-status ${configuredEmailMailboxes > 0 && connectedEmailMailboxes === configuredEmailMailboxes ? "ad-status--published" : "ad-status--pending"}`}>{configuredEmailMailboxes ? ui("email_imap_progress", "IMAP connected: {{connected}} / {{configured}} configured mailboxes", { connected: connectedEmailMailboxes, configured: configuredEmailMailboxes }) : ui("email_no_imap_accounts", "IMAP is not configured")}</span>
						<button type="button" onClick={() => void syncEmailInbox()} disabled={busyId === "email-sync"}>{busyId === "email-sync" ? ui("email_syncing", "Syncing…") : ui("email_sync", "Sync inbox")}</button>
					</div>
				</div>
				{unconfiguredEmailMailboxes.length > 0 && <aside className="ad-email-config-note" role="note">
					<strong>{ui("email_setup_title", "Inbox setup needed")}</strong>
					<p>{ui("email_account_setup_note", "{{mailboxes}} need IMAP setup before they can receive messages.", { mailboxes: unconfiguredEmailMailboxes.map((mailbox) => mailbox.address || mailbox.key).join(", ") })}</p>
				</aside>}
				<div className="ad-email-mailbox-status" aria-label={ui("email_mailbox_status", "Mailbox connection status")}>
					{emailInboxStatus?.mailboxes.map((mailbox) => {
						const imapConnected = mailbox.imapConfigured && Boolean(mailbox.lastSyncedAt) && !mailbox.lastError;
						return <article key={mailbox.key}>
							<strong>{mailbox.address || mailbox.key}</strong>
							<span className={imapConnected ? "is-ready" : mailbox.lastError ? "is-error" : ""}>{ui("email_status_imap", "IMAP")}: {!mailbox.imapConfigured ? ui("email_not_configured", "Not configured") : mailbox.lastError ? ui("email_connection_failed", "Sync failed") : imapConnected ? ui("email_connected", "Connected") : ui("email_not_checked", "Not connected yet")}</span>
							<span className={mailbox.smtpConfigured ? "is-ready" : ""}>{ui("email_replies_status", "Replies")}: {mailbox.smtpConfigured ? ui("email_replies_ready", "Ready") : ui("email_replies_unavailable", "Unavailable")}</span>
							{mailbox.lastError && <small role="status">{ui("email_sync_error_generic", "Sync failed. Check this mailbox's settings.")}</small>}
						</article>;
					})}
				</div>
				<p className="ad-email-archive-note">{ui("email_archive_note", "Archiving hides conversations from this inbox without deleting them from the connected mailbox.")}</p>
				<div className="ad-email-mailbox-tabs" role="tablist" aria-label={ui("email_mailbox_tabs", "Mailboxes")}>
					{emailInboxStatus?.mailboxes.map((mailbox) => {
						const count = emailInboxSummary?.byMailbox[mailbox.key];
						return <button key={mailbox.key} type="button" role="tab" aria-selected={emailMailboxKey === mailbox.key} className={emailMailboxKey === mailbox.key ? "is-active" : ""} onClick={() => {
							setEmailMailboxKey(mailbox.key);
							void loadEmailThreads(emailQuery, mailbox.key, emailStatusFilter);
						}}>
							<strong>{mailbox.address || mailbox.key}</strong>
							<span>{ui("email_thread_count", "{{count}} conversations", { count: count?.total ?? 0 })}</span>
						</button>;
					})}
					{(emailInboxSummary?.byMailbox.other?.total ?? 0) > 0 && <button type="button" role="tab" aria-selected={emailMailboxKey === "other"} className={emailMailboxKey === "other" ? "is-active" : ""} onClick={() => {
						setEmailMailboxKey("other");
						void loadEmailThreads(emailQuery, "other", emailStatusFilter);
					}}>
						<strong>{ui("email_other_mailbox", "Other messages")}</strong>
						<span>{ui("email_thread_count", "{{count}} conversations", { count: emailInboxSummary?.byMailbox.other.total ?? 0 })}</span>
					</button>}
				</div>
				<div className="ad-email-toolbar">
					<form onSubmit={(event) => { event.preventDefault(); void loadEmailThreads(); }}>
						<label className="ad-search"><span>⌕</span><input aria-label={ui("email_search", "Search inbox")} value={emailQuery} maxLength={180} onChange={(event) => setEmailQuery(event.target.value)} placeholder={ui("email_search_placeholder", "Search sender, subject or message")} /></label>
						<button type="submit">{ui("email_search", "Search inbox")}</button>
					</form>
					<span>{ui("email_thread_count", "{{count}} conversations", { count: emailThreadTotal })}</span>
				</div>
				<div className="ad-email-filters" role="group" aria-label={ui("email_status_filters", "Filter conversations")}>
					{emailFilterOptions.map((filter) => <button key={filter.key} type="button" className={emailStatusFilter === filter.key ? "is-active" : ""} aria-pressed={emailStatusFilter === filter.key} onClick={() => {
						setEmailStatusFilter(filter.key);
						void loadEmailThreads(emailQuery, emailMailboxKey, filter.key);
					}}>
						<span>{filter.label}</span><b>{filter.count}</b>
					</button>)}
				</div>
				<div className="ad-email-workspace">
					<div className="ad-email-threads" aria-label={ui("email_conversations", "Conversations")}>
						{emailThreads.map((thread) => <button
							className={`ad-email-thread ${emailThreadKey === thread.threadKey ? "is-selected" : ""}`}
							type="button"
							key={thread.threadKey}
							aria-pressed={emailThreadKey === thread.threadKey}
							onClick={() => void openEmailThread(thread.threadKey)}
						>
							<span className="ad-email-thread-top"><strong>{thread.fromName || thread.fromEmail}</strong><time dateTime={thread.latestAt}>{date(thread.latestAt)}</time></span>
							<span className="ad-email-thread-address">{thread.fromEmail}</span>
							<strong className="ad-email-thread-subject">{thread.subject}</strong>
							<span className="ad-email-thread-preview">{thread.preview || ui("email_no_preview", "No text preview available.")}</span>
							<span className="ad-email-thread-meta"><span>{ui(`email_source_${thread.source}`, thread.source.replaceAll("_", " "))}</span><small>{ui(`email_reply_status_${thread.replyStatus}`, thread.replyStatus.replaceAll("_", " "))}</small>{thread.unreadCount > 0 && <b>{ui("email_unread", "{{count}} unread", { count: thread.unreadCount })}</b>}</span>
						</button>)}
						{!emailThreads.length && <div className="ad-empty">{emailStatusFilter === "archived" ? ui("email_archived_empty", "No archived conversations.") : ui("email_empty", "No conversations found.")}</div>}
					</div>
					<section className="ad-email-conversation" aria-label={ui("email_conversation", "Email conversation")}>
						{emailThreadLoading && <div className="ad-empty" role="status">{ui("email_loading_thread", "Loading conversation…")}</div>}
						{!emailThreadLoading && emailThread && <div className="ad-email-conversation-inner">
							<header className="ad-email-conversation-header"><div><span className="ad-eyebrow">{ui("email_conversation", "CONVERSATION")}</span><h3>{emailThread.subject}</h3><p>{emailThread.messages.find((message) => message.direction === "inbound")?.fromEmail}</p></div><div className="ad-email-conversation-actions"><span className="ad-count-pill">{ui("email_messages_count", "{{count}} messages", { count: emailThread.messages.length })}</span><button type="button" className="ad-email-archive-button" onClick={() => void setEmailThreadArchived(!emailThread.isArchived)} disabled={busyId === "email-archive"}>{busyId === "email-archive" ? ui(emailThread.isArchived ? "email_restoring" : "email_archiving", emailThread.isArchived ? "Restoring…" : "Archiving…") : ui(emailThread.isArchived ? "email_restore" : "email_archive", emailThread.isArchived ? "Move to inbox" : "Archive")}</button></div></header>
							<div className="ad-email-messages">{emailThread.messages.map((message) => <article className={`ad-email-message ${message.direction === "outbound" ? "is-outbound" : ""}`} key={message.id}>
								<div className="ad-email-message-heading"><strong>{message.direction === "outbound" ? ui("email_from_ponyo", "Ponyo") : message.fromName || message.fromEmail}</strong><time dateTime={message.receivedAt}>{date(message.receivedAt)}</time></div>
								{message.direction === "outbound" && <small className="ad-email-delivery-status">{ui(`email_delivery_${message.deliveryStatus}`, message.deliveryStatus)}</small>}
								<p className="ad-email-message-body">{message.body || ui("email_no_body", "No message text was provided.")}</p>
							</article>)}</div>
							<form className="ad-email-reply-form" onSubmit={(event) => void sendEmailReply(event)}>
								<div className="ad-email-reply-heading"><h4>{ui("email_reply_title", "Reply")}</h4><label htmlFor="admin-email-template">{ui("email_template", "Reply template")}<PonyoSelect
									id="admin-email-template"
									value={emailReplyTemplate}
									onChange={(value) => {
										const selected = emailReplyTemplates.find((template) => template.id === value);
										setEmailReplyTemplate(value);
										if (selected) setEmailReplyBody(selected.body);
									}}
									label={ui("email_template", "Reply template")}
									options={[
										{ value: "", label: ui("email_template_custom", "Write a reply") },
										...emailReplyTemplates.map((template) => ({ value: template.id, label: template.label })),
									]}
								/></label></div>
								{emailThread.replyFrom && <p className="ad-email-reply-from">{ui("email_replying_from", "Replying from {{email}}", { email: emailThread.replyFrom })}</p>}
								<label className="ad-email-reply-label" htmlFor="admin-email-reply">{ui("email_reply_body", "Message")}</label>
								<textarea id="admin-email-reply" value={emailReplyBody} onChange={(event) => setEmailReplyBody(event.target.value)} maxLength={5000} rows={6} required disabled={!emailThread.replyConfigured} placeholder={emailThread.replyConfigured ? ui("email_reply_placeholder", "Write your reply. Templates can be edited before sending.") : ui("email_reply_unavailable", "Configure this address's IMAP and SMTP password to reply.")} />
								<div className="ad-email-reply-footer"><span>{emailThread.messages.find((message) => message.direction === "inbound")?.fromEmail}</span><button className="ad-primary-button" type="submit" disabled={!emailThread.replyConfigured || !emailReplyBody.trim() || busyId === "email-reply"}>{busyId === "email-reply" ? ui("email_sending", "Queueing…") : ui("email_send_reply", "Send reply")}<span>↗</span></button></div>
							</form>
						</div>}
						{!emailThreadLoading && !emailThread && <div className="ad-empty">{ui("email_select_conversation", "Select a conversation to view and reply.")}</div>}
					</section>
				</div>
			</section>}
			{section === "maker-applications" && <section className={`ad-panel ad-collapsible-table ${collapsedTables["maker-applications"] ? "is-collapsed" : ""}`}><div className="ad-panel-heading"><div><span className="ad-eyebrow">INDEPENDENT MAKERS</span><h2>Applications to review</h2><p>Private applicant details are visible only in this admin workspace.</p></div><span className="ad-count-pill">{makerApplications.length} applications</span><AdminTableCollapseButton collapsed={collapsedTables["maker-applications"]} onClick={() => toggleTableCollapsed("maker-applications")} t={ui} /></div><div className="ad-table-wrap"><table className="ad-table"><thead><tr><th>MAKER</th><th>CONTACT</th><th>PRODUCT</th><th>APPLICATION DETAILS</th><th>STATUS</th></tr></thead><tbody>{visibleRows(makerApplications, "maker-applications").map((application) => <tr key={application.id}><td><strong>{application.makerName}</strong><small>{application.country} · {application.city}</small><small>{date(application.createdAt)}</small></td><td><strong>{application.contactPerson}</strong><a href={`mailto:${application.email}`}>{application.email}</a>{application.website && <a href={application.website} target="_blank" rel="noreferrer noopener">Website ↗</a>}{application.socialMedia && <a href={application.socialMedia} target="_blank" rel="noreferrer noopener">Social ↗</a>}</td><td><a href={application.productUrl} target="_blank" rel="noreferrer noopener">{application.productUrl} ↗</a><small>{application.priceRange}</small></td><td><details className="ad-application-details"><summary>Materials, evidence &amp; photos</summary><p>{application.productDescription}</p><p><strong>Demand evidence:</strong> {application.provenDesireEvidence}</p><p><strong>Materials:</strong> {application.materials}</p><p><strong>Ponyo exclusivity:</strong> {application.ponyoExclusivity}</p><div className="maker-photo-preview">{application.productPhotos.map((photo, index) => <span key={index}><Image src={photo} alt={`${application.makerName} product example ${index + 1}`} width={100} height={100} unoptimized /></span>)}</div></details></td>			<td><PonyoSelect label={`Application status for ${application.makerName}`} value={application.status} disabled={busyId === application.id} compact onChange={(value) => void updateMakerApplication(application, value as MakerApplicationStatus)} options={[{ value: "pending", label: "Pending" }, { value: "reviewing", label: "Reviewing" }, { value: "accepted", label: "Accepted" }, { value: "declined", label: "Declined" }]} /></td></tr>)}</tbody></table>{!makerApplications.length && <div className="ad-empty">No maker applications have been submitted.</div>}</div><AdminTablePagination page={tablePaging["maker-applications"].page} pageSize={tablePaging["maker-applications"].pageSize} total={makerApplications.length} onPageChange={(page) => changeTablePage("maker-applications", page)} onPageSizeChange={(pageSize) => changeTablePageSize("maker-applications", pageSize)} t={ui} /></section>}
			{section === "maker-applications" && <section className="ad-panel ad-onboarding-review">
				<div className="ad-panel-heading"><div><span className="ad-eyebrow">PARTNER SETUP</span><h2>Maker onboarding</h2><p>Acceptance is separate from supplier activation. Review terms before creating partner records.</p></div><span className="ad-count-pill">{makerOnboardings.filter((onboarding) => onboarding.status === "pending_review").length} awaiting review</span></div>
				{makerOnboardings.length ? <div className="ad-submission-grid">{makerOnboardings.map((onboarding) => <article className="ad-submission-card" key={onboarding.id}>
					<div className="ad-panel-heading"><div><span className="ad-eyebrow">{onboarding.email} · {onboarding.country}</span><h3>{onboarding.makerName}</h3><p>{onboarding.contactPerson} · {onboarding.city}</p></div><span className={`ad-status ad-status--${onboarding.status === "approved" ? "published" : onboarding.status === "pending_review" ? "pending" : "manual_review"}`}>{onboarding.status.replaceAll("_", " ")}</span></div>
					<details><summary>Review partner details</summary>
						<p><strong>Brand story:</strong> {onboarding.brandStory || "Not provided"}</p>
						<p><strong>Philosophy:</strong> {onboarding.philosophy || "Not provided"}</p>
						<p><strong>Process:</strong> {onboarding.process || "Not provided"}</p>
						<p><strong>Specialties:</strong> {onboarding.specialties.join(", ") || "Not provided"} · <strong>Categories:</strong> {onboarding.productCategories.join(", ") || "Not provided"}</p>
						<p><strong>Capacity/month:</strong> {onboarding.productionCapacity ?? "Not provided"} · <strong>Shipping:</strong> {onboarding.shippingResponsibility || "Not provided"} · {onboarding.shippingMethod || ""}</p>
						<p><strong>Returns:</strong> {onboarding.returnPolicy || "Not provided"}</p>
						<p><strong>Exclusivity:</strong> {onboarding.exclusivityTerms || "Not provided"}</p>
					</details>
					{onboarding.reviewNote && <p><strong>Review note:</strong> {onboarding.reviewNote}</p>}
					{onboarding.status === "pending_review" && <div className="ad-row-actions">
						<button className="ad-row-action" type="button" disabled={busyId === onboarding.id} onClick={() => void decideMakerOnboarding(onboarding, "approve")}>Approve partner setup &amp; invite supplier</button>
						<button className="ad-row-action" type="button" disabled={busyId === onboarding.id} onClick={() => void decideMakerOnboarding(onboarding, "reject")}>Reject onboarding</button>
					</div>}
					{onboarding.status === "approved" && <p>Brand and inactive supplier records are linked. The supplier becomes active only after accepting the separate invitation.</p>}
				</article>)}</div> : <div className="ad-empty">No maker onboarding invitations have been issued.</div>}
			</section>}
			{section === "suppliers" && <>
				<section className="ad-panel">
					<div className="ad-panel-heading"><div><span className="ad-eyebrow">PONYO APPROVAL REQUIRED</span><h2>Supplier change requests</h2><p>Capacity, wholesale cost, MOQ and lead time remain unchanged on the storefront until approved.</p></div><span className="ad-count-pill">{supplierOfferChanges.length} pending</span></div>
					{supplierOfferChanges.length ? <div className="ad-detail-columns">{supplierOfferChanges.map((change) => {
						const projectedRetail = Math.floor((change.proposed.costAmount * 120 + 50) / 100);
						return <article className="ad-panel" key={change.id}>
							<div className="ad-panel-heading"><div><span className="ad-eyebrow">{change.supplierName} · {change.variantSku}</span><h3>{change.productName}</h3><p>Submitted {date(change.submittedAt)}</p></div><span className="ad-status ad-status--pending">Pending</span></div>
							<p><strong>Current:</strong> capacity {change.current.productionCapacity}, wholesale {amount(change.current.costAmount, change.currency, formatPrice)}, MOQ {change.current.minimumOrderQuantity}, lead time {change.current.leadTimeDays} days{change.current.isPrimary ? " · current primary" : ""}</p>
							<p><strong>Proposed:</strong> capacity {change.proposed.productionCapacity}, wholesale {amount(change.proposed.costAmount, change.currency, formatPrice)}, MOQ {change.proposed.minimumOrderQuantity}, lead time {change.proposed.leadTimeDays} days</p>
							<p>Retail if selected as primary: <strong>{amount(projectedRetail, change.currency, formatPrice)}</strong> (wholesale + 20%).</p>
							<div className="ad-row-actions">
								<button className="ad-row-action" type="button" disabled={busyId === change.id} onClick={() => void decideSupplierOfferChange(change, "approve", change.current.isPrimary)}>{change.current.isPrimary ? "Approve & keep primary" : "Approve terms"}</button>
								{!change.current.isPrimary && <button className="ad-row-action" type="button" disabled={busyId === change.id} onClick={() => void decideSupplierOfferChange(change, "approve", true)}>Approve &amp; make primary</button>}
								<button className="ad-row-action" type="button" disabled={busyId === change.id} onClick={() => void decideSupplierOfferChange(change, "reject")}>Reject</button>
							</div>
						</article>;
					})}</div> : <div className="ad-empty">No supplier changes are waiting for review.</div>}
				</section>
				<section className={`ad-panel ad-collapsible-table ${collapsedTables.suppliers ? "is-collapsed" : ""}`}><div className="ad-panel-heading"><div><span className="ad-eyebrow">PARTNER DIRECTORY</span><h2>Supplier relationships</h2><p className="ad-partner-difference">{ui("supplier_brand_difference", "A supplier is a sourcing and stock partner for Ponyo. A brand is the customer-facing maker name and story shown with products.")}</p></div><span className="ad-count-pill">{suppliers.length} suppliers</span><AdminTableCollapseButton collapsed={collapsedTables.suppliers} onClick={() => toggleTableCollapsed("suppliers")} t={ui} /></div><div className="ad-table-wrap"><table className="ad-table"><thead><tr><th>SUPPLIER</th><th>CODE</th><th>ACCOUNTS</th><th>APPROVED OFFERS</th><th>TYPE</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{visibleRows(suppliers, "suppliers").map((supplier) => <tr key={supplier.id}><td><strong>{supplier.name}</strong><small>{supplier.contactEmail ?? "No contact email"}</small></td><td>{supplier.code}</td><td>{supplier.accountCount}</td><td>{supplier.offerCount}</td><td>{supplier.isDemo ? "Demo" : "Partner"}</td><td><span className={`ad-status ${supplier.active ? "ad-status--published" : "ad-status--pending"}`}>{supplier.active ? "Active" : "Paused"}</span></td><td><button className="ad-row-action" type="button" disabled={busyId === supplier.id} onClick={() => void toggleSupplier(supplier)}>{supplier.active ? "Pause" : "Activate"}</button></td></tr>)}</tbody></table></div><AdminTablePagination page={tablePaging.suppliers.page} pageSize={tablePaging.suppliers.pageSize} total={suppliers.length} onPageChange={(page) => changeTablePage("suppliers", page)} onPageSizeChange={(pageSize) => changeTablePageSize("suppliers", pageSize)} t={ui} /></section>
			</>}
			{section === "newsletter" && <>
				<div className="ad-toolbar">
					<label className="ad-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { setTablePaging((current) => ({ ...current, newsletter: { ...current.newsletter, page: 0 } })); void loadSection("newsletter", query, 0); } }} placeholder={ui("newsletter_search", "Search email")} /></label>
					<button type="button" onClick={() => { setTablePaging((current) => ({ ...current, newsletter: { ...current.newsletter, page: 0 } })); void loadSection("newsletter", query, 0); }}>{ui("newsletter_search_button", "Search subscribers")}</button>
					<span>{newsletterSubscribers.total} {ui("newsletter_subscriber_count", "subscribers")}</span>
				</div>
				<section className={`ad-panel ad-collapsible-table ${collapsedTables.newsletter ? "is-collapsed" : ""}`}>
					<div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("newsletter_eyebrow", "NEWSLETTER")}</span><h2>{ui("newsletter_title", "Newsletter subscribers")}</h2><p>{ui("newsletter_note", "Only customers who subscribed to general Ponyo updates appear here. Product waitlists are separate.")}</p></div><span className="ad-count-pill">{newsletterSubscribers.total} {ui("newsletter_subscriber_count", "subscribers")}</span><AdminTableCollapseButton collapsed={collapsedTables.newsletter} onClick={() => toggleTableCollapsed("newsletter")} t={ui} /></div>
					<div className="ad-table-wrap"><table className="ad-table"><thead><tr><th>{ui("newsletter_email", "EMAIL")}</th><th>{ui("newsletter_status", "STATUS")}</th><th>{ui("newsletter_subscribed_at", "SUBSCRIBED")}</th></tr></thead><tbody>{newsletterSubscribers.items.map((subscriber) => <tr key={subscriber.id}><td><a href={`mailto:${subscriber.email}`}>{subscriber.email}</a></td><td><span className={`ad-status ${subscriber.status === "subscribed" ? "ad-status--published" : "ad-status--pending"}`}>{subscriber.status.replaceAll("_", " ")}</span></td><td>{date(subscriber.createdAt)}</td></tr>)}</tbody></table>{!newsletterSubscribers.items.length && <div className="ad-empty">{ui("newsletter_empty", "No newsletter subscribers yet.")}</div>}</div>
					<AdminTablePagination page={tablePaging.newsletter.page} pageSize={tablePaging.newsletter.pageSize} total={newsletterSubscribers.total} onPageChange={(page) => changeTablePage("newsletter", page)} onPageSizeChange={(pageSize) => changeTablePageSize("newsletter", pageSize)} t={ui} />
					<form className="ad-newsletter-campaign" onSubmit={(event) => reviewNewsletterCampaign(event)}>
						<div><span className="ad-eyebrow">{ui("newsletter_campaign_eyebrow", "SEND AN UPDATE")}</span><h3>{ui("newsletter_campaign_title", "Compose a newsletter")}</h3><p>{ui("newsletter_campaign_note", "This email goes to every subscribed address, not just the current search results. Each message includes an unsubscribe link.")}</p></div>
						<label>{ui("newsletter_campaign_subject", "Subject")}<input value={newsletterCampaignSubject} onChange={(event) => setNewsletterCampaignSubject(event.target.value)} maxLength={200} required disabled={newsletterCampaignConfirmOpen || busyId === "newsletter-campaign"} /></label>
						<label>{ui("newsletter_campaign_body", "Message")}<textarea value={newsletterCampaignBody} onChange={(event) => setNewsletterCampaignBody(event.target.value)} maxLength={10000} rows={7} required disabled={newsletterCampaignConfirmOpen || busyId === "newsletter-campaign"} /></label>
						{newsletterCampaignConfirmOpen
							? <div className="ad-newsletter-confirm" role="group" aria-label={ui("newsletter_campaign_confirm", "Confirm newsletter send")}><strong>{ui("newsletter_campaign_confirm_count", "Send this newsletter to {{count}} subscribed addresses?", { count: newsletterSubscribers.subscribedCount })}</strong><div><button className="ad-primary-button" type="button" onClick={() => void sendNewsletterCampaign()} disabled={busyId === "newsletter-campaign"}>{busyId === "newsletter-campaign" ? ui("newsletter_campaign_sending", "Queueing…") : ui("newsletter_campaign_send", "Confirm and queue")}<span>↗</span></button><button type="button" onClick={() => { setNewsletterCampaignConfirmOpen(false); setNewsletterCampaignRequestId(""); }} disabled={busyId === "newsletter-campaign"}>{ui("newsletter_campaign_cancel", "Cancel")}</button></div></div>
							: <button className="ad-primary-button" type="submit" disabled={!newsletterSubscribers.subscribedCount || !newsletterCampaignSubject.trim() || !newsletterCampaignBody.trim()}>{ui("newsletter_campaign_review", "Review recipients")}<span>→</span></button>}
					</form>
				</section>
			</>}
			{section === "customers" && <><div className="ad-toolbar"><label className="ad-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { setTablePaging((current) => ({ ...current, customers: { ...current.customers, page: 0 } })); void loadSection("customers", query, 0); } }} placeholder="Customer name or email" /></label><button type="button" onClick={() => { setTablePaging((current) => ({ ...current, customers: { ...current.customers, page: 0 } })); void loadSection("customers", query, 0); }}>Search customers</button></div><section className={`ad-panel ad-collapsible-table ${collapsedTables.customers ? "is-collapsed" : ""}`}><div className="ad-panel-heading"><div><span className="ad-eyebrow">CUSTOMER DIRECTORY</span><h2>Customers</h2></div><span className="ad-count-pill">{customers.total} customers</span><AdminTableCollapseButton collapsed={collapsedTables.customers} onClick={() => toggleTableCollapsed("customers")} t={ui} /></div><div className="ad-table-wrap"><table className="ad-table"><thead><tr><th>CUSTOMER</th><th>EMAIL</th><th>VERIFICATION</th><th>JOINED</th></tr></thead><tbody>{customers.items.map((customer) => <tr key={customer.id}><td><strong>{customer.firstName} {customer.lastName}</strong></td><td>{customer.email}</td><td><span className={`ad-status ${customer.emailVerified ? "ad-status--published" : "ad-status--pending"}`}>{customer.emailVerified ? "Verified" : "Pending"}</span></td><td>{date(customer.createdAt)}</td></tr>)}</tbody></table></div><AdminTablePagination page={tablePaging.customers.page} pageSize={tablePaging.customers.pageSize} total={customers.total} onPageChange={(page) => changeTablePage("customers", page)} onPageSizeChange={(pageSize) => changeTablePageSize("customers", pageSize)} t={ui} /></section></>}
			{section === "admin-accounts" && <>
				<section className="ad-panel ad-admin-account-panel">
					<div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("admin_accounts_hint", "Manage operations access")}</span><h2>{ui("admin_account_form_title", "Create an admin account")}</h2><p>{ui("admin_account_form_note", "Only current admins can provision access. Share the temporary password securely with the new admin.")}</p></div></div>
					<form className="ad-admin-account-form" onSubmit={createAdminAccount}>
						<label>{ui("first_name", "First name")}<input value={newAdmin.firstName} onChange={(event) => setNewAdmin((current) => ({ ...current, firstName: event.target.value }))} autoComplete="given-name" maxLength={120} required /></label>
						<label>{ui("last_name", "Last name")}<input value={newAdmin.lastName} onChange={(event) => setNewAdmin((current) => ({ ...current, lastName: event.target.value }))} autoComplete="family-name" maxLength={120} /></label>
						<label>{ui("email", "Email")}<input type="email" value={newAdmin.email} onChange={(event) => setNewAdmin((current) => ({ ...current, email: event.target.value }))} autoComplete="email" maxLength={320} required /></label>
						<label>{ui("temporary_password", "Temporary password")}<input type="password" value={newAdmin.password} onChange={(event) => setNewAdmin((current) => ({ ...current, password: event.target.value }))} autoComplete="new-password" minLength={8} maxLength={128} required /><small>{ui("temporary_password_requirements", "At least 8 characters, including a number and a special character.")}</small></label>
						<button className="ad-primary-button" type="submit" disabled={busyId === "create-admin"}>{busyId === "create-admin" ? ui("creating", "Creating…") : ui("create_admin_access", "Create admin access")}<span>↗</span></button>
					</form>
				</section>
				<section className={`ad-panel ad-collapsible-table ${collapsedTables["admin-accounts"] ? "is-collapsed" : ""}`}><div className="ad-panel-heading"><div><span className="ad-eyebrow">{ui("current_admins", "CURRENT ADMINS")}</span><h2>{ui("admin_accounts_title", "Admin accounts")}</h2></div><span className="ad-count-pill">{ui("admin_count", "{{count}} accounts", { count: adminAccounts.length })}</span><AdminTableCollapseButton collapsed={collapsedTables["admin-accounts"]} onClick={() => toggleTableCollapsed("admin-accounts")} t={ui} /></div>
					<div className="ad-table-wrap"><table className="ad-table"><thead><tr><th>{ui("admin_table_name", "ADMIN")}</th><th>{ui("admin_table_email", "EMAIL")}</th><th>{ui("admin_table_access", "ACCESS")}</th><th>{ui("admin_table_created", "CREATED")}</th><th>{ui("admin_table_actions", "ACTIONS")}</th></tr></thead><tbody>{visibleRows(adminAccounts, "admin-accounts").map((account) => {
						const revokeDisabled = account.id === admin?.id || adminAccounts.length <= 1;
						return <tr key={account.id}>
							<td><strong>{account.firstName} {account.lastName}</strong></td>
							<td>{account.email}</td>
							<td><span className={`ad-status ${account.emailVerified ? "ad-status--published" : "ad-status--pending"}`}>{account.emailVerified ? ui("verified_admin", "Verified admin") : ui("admin_email_unverified", "Email not verified")}</span></td>
							<td>{date(account.createdAt)}</td>
							<td><div className="ad-admin-account-actions">
								<button className="ad-row-action" type="button" disabled={busyId === account.id} onClick={() => startAdminAccountEdit(account)}>{ui("edit_admin_account", "Edit")}</button>
								<button className="ad-row-action ad-row-action--danger" type="button" disabled={busyId === account.id || revokeDisabled} title={revokeDisabled ? ui("admin_access_protected_hint", "You cannot revoke your own or the last admin account.") : undefined} onClick={() => void revokeAdminAccount(account)}>{ui("revoke_admin_access", "Revoke access")}</button>
							</div>{revokeDisabled && <small>{ui("admin_access_protected_hint", "You cannot revoke your own or the last admin account.")}</small>}</td>
						</tr>;
					})}</tbody></table>{!adminAccounts.length && <div className="ad-empty">{ui("no_admin_accounts", "No admin accounts were returned.")}</div>}</div>
					<AdminTablePagination page={tablePaging["admin-accounts"].page} pageSize={tablePaging["admin-accounts"].pageSize} total={adminAccounts.length} onPageChange={(page) => changeTablePage("admin-accounts", page)} onPageSizeChange={(pageSize) => changeTablePageSize("admin-accounts", pageSize)} t={ui} />
					{editingAdmin && <form className="ad-admin-account-form ad-admin-account-edit-form" onSubmit={saveAdminAccount}>
						<div className="ad-admin-account-edit-heading"><h3>{ui("admin_edit_title", "Edit admin account")}</h3><button className="ad-row-action" type="button" onClick={() => setEditingAdmin(null)}>{ui("cancel_admin_edit", "Cancel")}</button></div>
						<label>{ui("first_name", "First name")}<input value={editingAdmin.firstName} onChange={(event) => setEditingAdmin((current) => current ? { ...current, firstName: event.target.value } : current)} autoComplete="given-name" maxLength={120} required /></label>
						<label>{ui("last_name", "Last name")}<input value={editingAdmin.lastName} onChange={(event) => setEditingAdmin((current) => current ? { ...current, lastName: event.target.value } : current)} autoComplete="family-name" maxLength={120} /></label>
						<label>{ui("email", "Email")}<input type="email" value={editingAdmin.email} onChange={(event) => setEditingAdmin((current) => current ? { ...current, email: event.target.value } : current)} autoComplete="email" maxLength={320} required /></label>
						<label>{ui("new_admin_password", "New password (optional)")}<input type="password" value={editingAdmin.password} onChange={(event) => setEditingAdmin((current) => current ? { ...current, password: event.target.value } : current)} autoComplete="new-password" minLength={8} maxLength={128} /><small>{ui("new_admin_password_hint", "Leave blank to keep the current password. A new password needs at least 8 characters, a number, and a special character.")}</small></label>
						<button className="ad-primary-button" type="submit" disabled={busyId === editingAdmin.id}>{busyId === editingAdmin.id ? ui("saving_admin_changes", "Saving…") : ui("save_admin_changes", "Save changes")}<span>↗</span></button>
					</form>}
				</section>
			</>}
			{section === "fulfillment" && <><div className="ad-fulfillment-summary"><strong>{metrics?.ordersAwaitingFulfillment ?? 0}</strong><span>paid orders awaiting fulfillment action</span><p>Customer orders may split across suppliers. Select an order to inspect supplier confirmations and shipment tracking.</p></div><section className={`ad-panel ad-collapsible-table ${collapsedTables.fulfillment ? "is-collapsed" : ""}`}><div className="ad-panel-heading"><div><span className="ad-eyebrow">SUPPLIER ROUTING</span><h2>Orders to fulfill</h2></div><span className="ad-count-pill">{orders.total} orders</span><AdminTableCollapseButton collapsed={collapsedTables.fulfillment} onClick={() => toggleTableCollapsed("fulfillment")} t={ui} /></div><div className="ad-table-wrap"><table className="ad-table"><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>FULFILLMENT</th><th>SUPPLIER ROUTING</th><th>TOTAL</th><th>ACTION</th></tr></thead><tbody>{orders.items.map((order) => <tr key={order.id} className={selectedOrderId === order.id ? "is-selected" : ""} onClick={() => { setSelectedOrderId(order.id); setOrderDetail(null); }}><td><strong>{order.orderNumber}</strong><small>{date(order.createdAt)}</small></td><td>{order.customerEmail}</td><td>{order.fulfillmentStatus.replaceAll("_", " ")}</td><td>{order.supplierFulfillmentStatus.replaceAll("_", " ")}</td><td>{amount(order.totalAmount, order.currency, formatPrice)}</td><td><button className="ad-row-action" type="button" disabled={busyId === order.id || order.paymentStatus !== "paid"} onClick={(event) => { event.stopPropagation(); void planSupplierOrders(order); }}>{busyId === order.id ? "Planning…" : "Plan suppliers"}</button></td></tr>)}</tbody></table>{!orders.items.length && <div className="ad-empty">No paid orders need fulfillment right now.</div>}</div><AdminTablePagination page={tablePaging.fulfillment.page} pageSize={tablePaging.fulfillment.pageSize} total={orders.total} onPageChange={(page) => changeTablePage("fulfillment", page)} onPageSizeChange={(pageSize) => changeTablePageSize("fulfillment", pageSize)} t={ui} /></section>{orderDetail && <section className="ad-panel ad-order-detail"><div className="ad-panel-heading"><div><span className="ad-eyebrow">ORDER DETAIL</span><h2>{orderDetail.orderNumber}</h2></div><button type="button" onClick={() => setOrderDetail(null)}>Close</button></div><div className="ad-detail-columns"><section><h3>Supplier purchase orders</h3>{orderDetail.supplierFulfillments.map((po) => <article key={po.purchaseOrderId}><span><strong>{po.purchaseOrderNumber} · {po.supplier}</strong><small>{po.status.replaceAll("_", " ")}</small></span><small>{po.items.length} lines</small></article>)}{!orderDetail.supplierFulfillments.length && <p className="ad-detail-empty">No supplier PO has been planned yet.</p>}</section><section><h3>Shipments &amp; tracking</h3>{orderDetail.shipments.map((shipment) => <article key={shipment.id}><span><strong>{shipment.number} · {shipment.carrier}</strong><small>{shipment.status.replaceAll("_", " ")} · {shipment.trackingNumber}</small></span>{shipment.trackingUrl && <a href={shipment.trackingUrl} target="_blank" rel="noreferrer">Track ↗</a>}</article>)}{!orderDetail.shipments.length && <p className="ad-detail-empty">No shipment records yet.</p>}</section></div></section>}</>}
			{section === "brands" && <section className={`ad-panel ad-collapsible-table ${collapsedTables.brands ? "is-collapsed" : ""}`}><div className="ad-panel-heading"><div><span className="ad-eyebrow">CURATED PARTNERS</span><h2>Maker profile studio</h2><p className="ad-partner-difference">{ui("brand_supplier_difference", "A brand is the public maker identity and story customers see. It is different from a supplier, which manages sourcing and product stock for Ponyo.")}</p></div><span className="ad-count-pill">{brands.length} profiles</span><AdminTableCollapseButton collapsed={collapsedTables.brands} onClick={() => toggleTableCollapsed("brands")} t={ui} /></div><div className="ad-table-wrap"><table className="ad-table"><thead><tr><th>MAKER</th><th>SLUG</th><th>CATALOG PRODUCTS</th><th>RECORD TYPE</th><th>PROFILE</th></tr></thead><tbody>{visibleRows(brands, "brands").map((brand) => <tr key={brand.id}><td><strong>{brand.name}</strong></td><td>{brand.slug}</td><td>{brand.productCount}</td><td>{brand.isDemo ? "Demo seed" : "Curated catalog"}</td><td>{brand.isDemo ? <small>Demo records are not shown as maker profiles.</small> : <BrandProfileEditor brand={brand} />}</td></tr>)}</tbody></table>{!brands.length && <div className="ad-empty">No maker profiles exist yet.</div>}</div><AdminTablePagination page={tablePaging.brands.page} pageSize={tablePaging.brands.pageSize} total={brands.length} onPageChange={(page) => changeTablePage("brands", page)} onPageSizeChange={(pageSize) => changeTablePageSize("brands", pageSize)} t={ui} /><p className="ad-brand-note">Publish only maker stories, images, materials, and process details confirmed by the maker.</p></section>}
			<footer className="ad-footer">A softer marketplace, run with care <span>♡</span><Link href="/pages/contact">Need a hand? Contact Ponyo</Link></footer>
		</section>
	</main>;
}
