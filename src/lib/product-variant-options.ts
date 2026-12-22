export type ProductOptionGroup = [name: string, values: string[]];
export type ProductOptionKind = "color" | "size";
type ProductVariantOptions = { options?: Record<string, string> };

const localizedColorOptionNames = new Set([
	"色", "カラー", "颜色", "顏色", "색상", "색깔", "컬러", "warna",
]);
const localizedSizeOptionNames = new Set([
	"サイズ", "大きさ", "크기", "사이즈", "尺码", "尺寸", "talla", "tamaño", "tamanho", "ukuran",
]);
const localizedSizeValues: Record<string, string> = {
	"小さめ": "small", "ふつう": "medium", "大きめ": "large",
	"소형": "small", "중형": "medium", "대형": "large",
};

function normalizeOptionName(value: string) {
	return value.normalize("NFKC").trim().toLowerCase().replace(/[\s_-]+/g, "");
}

export function getProductOptionKind(name: string): ProductOptionKind | null {
	const normalized = normalizeOptionName(name);
	if (
		normalized.startsWith("color")
		|| normalized.startsWith("colour")
		|| localizedColorOptionNames.has(normalized)
	) return "color";
	if (
		normalized.startsWith("size")
		|| localizedSizeOptionNames.has(normalized)
	) return "size";
	return null;
}

function colorParts(value: string) {
	return value.normalize("NFKC").split(/\s+(?:and|y|dan)\s+|(?:과|와|및|と|和)|[\/,&、・]/iu)
		.map((part) => normalizeOptionName(part))
		.filter(Boolean);
}

function optionValueKey(name: string, value: string) {
	const normalized = normalizeOptionName(value);
	const kind = getProductOptionKind(name);
	if (kind === "color") {
		return colorParts(value)
			.map((part) => localizedColorValues[part] ?? part)
			.sort()
			.join("|");
	}
	if (kind === "size") return localizedSizeValues[normalized] ?? normalized;
	return normalized;
}

export function productOptionValuesMatch(name: string, first: string, second: string) {
	return optionValueKey(name, first) === optionValueKey(name, second);
}

export function getVariantOptionValue(options: Record<string, string> | undefined, optionName: string) {
	const kind = getProductOptionKind(optionName);
	const match = Object.entries(options ?? {}).find(([name]) =>
		kind ? getProductOptionKind(name) === kind : name === optionName,
	);
	return match?.[1];
}

export function productVariantHasOption(options: Record<string, string> | undefined, optionName: string, value: string) {
	const candidate = getVariantOptionValue(options, optionName);
	return candidate !== undefined && productOptionValuesMatch(optionName, candidate, value);
}

export function groupProductVariantOptions(variants: readonly ProductVariantOptions[]): ProductOptionGroup[] {
	const groups = new Map<string, ProductOptionGroup>();
	for (const variant of variants) {
		for (const [name, value] of Object.entries(variant.options ?? {})) {
			if (!value) continue;
			const kind = getProductOptionKind(name);
			const groupKey = kind ?? name;
			const groupName = kind === "color" ? "Color" : kind === "size" ? "Size" : name;
			const group = groups.get(groupKey) ?? [groupName, []];
			if (!group[1].some((existing) => productOptionValuesMatch(groupName, existing, value))) {
				group[1].push(value);
			}
			groups.set(groupKey, group);
		}
	}
	return Array.from(groups.values());
}

export function visibleProductOptionGroups(groups: ProductOptionGroup[]) {
	return groups.filter(([name, values]) => values.length > 1 || getProductOptionKind(name) === null);
}

const colorValues: Record<string, string> = {
	cream: "#f0e5ce", white: "#fffdf7", pink: "#e9adbd", rose: "#dba3a0",
	mint: "#99b4a1", green: "#99b4a1", blue: "#93adca", grey: "#92918e",
	gray: "#92918e", yellow: "#e7c96b", gold: "#c6a24f", charcoal: "#45413f",
	black: "#34302e", orange: "#df956d", caramel: "#bb805b", taupe: "#a68e7e",
	brown: "#9d7052", red: "#c85e53", navy: "#435371", lavender: "#aa91bf",
	silver: "#b7b7b7",
};

const localizedColorValues: Record<string, string> = {
	"ゴールド": "gold", "金色": "gold", "金": "gold", "골드": "gold", "금색": "gold",
	"ピンク": "pink", "핑크": "pink", "분홍": "pink", "분홍색": "pink", "粉色": "pink", "粉红色": "pink", "rosa": "pink", "merahmuda": "pink",
	"クリーム": "cream", "クリーム色": "cream", "크림색": "cream", "奶油色": "cream", "米色": "cream",
	"白": "white", "白色": "white", "흰색": "white", "흰": "white",
	"黒": "black", "黒色": "black", "검정": "black", "검정색": "black", "黑色": "black",
	"緑": "green", "緑色": "green", "초록색": "green", "녹색": "green", "绿色": "green",
	"青": "blue", "青色": "blue", "파랑": "blue", "파란색": "blue", "蓝色": "blue",
	"黄色": "yellow", "노랑": "yellow", "노란색": "yellow",
	"グレー": "gray", "灰色": "gray", "회색": "gray",
	"茶色": "brown", "갈색": "brown", "棕色": "brown",
	"赤": "red", "赤色": "red", "빨간색": "red", "红色": "red",
	"オレンジ": "orange", "주황색": "orange", "橙色": "orange",
	"ネイビー": "navy", "ネイビー色": "navy", "네이비색": "navy", "藏青色": "navy",
	"ラベンダー色": "lavender", "라벤더색": "lavender",
	"キャラメル": "caramel", "キャラメル色": "caramel", "캐러멜색": "caramel",
	"ミント": "mint", "ミントグリーン": "mint", "민트색": "mint", "薄荷色": "mint",
	"チャコール": "charcoal", "차콜색": "charcoal",
	"銀色": "silver", "은색": "silver", "银色": "silver",
};

export function productColorFill(value: string): string {
	const parts = colorParts(value);
	const fills = parts.map((part) => {
		const canonical = localizedColorValues[part] ?? part;
		return colorValues[canonical]
			?? Object.entries(colorValues).find(([name]) => canonical.includes(name))?.[1]
			?? "#d7d0c3";
	});
	return fills.length > 1
		? `linear-gradient(135deg, ${fills[0]} 0 50%, ${fills[1]} 50% 100%)`
		: fills[0] ?? "#d7d0c3";
}
