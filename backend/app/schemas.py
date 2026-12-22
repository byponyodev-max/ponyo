import base64
import binascii
import re
from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import AnyHttpUrl, BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.shipping import SUPPORTED_SHIPPING_COUNTRIES


PRODUCT_SIZE_TIERS = ("Small", "Medium", "Large", "XL")


class VariantOut(BaseModel):
    id: str
    sku: str
    title: str
    priceAmount: int
    currency: str
    compareAtAmount: int | None = None
    availability: str
    options: dict[str, str] = Field(default_factory=dict)
    galleryImages: list[dict[str, str]] = Field(default_factory=list)
    dimensions: str | None = None
    weightGrams: int | None = None
    editionCount: int | None = None
    estimatedDeliveryDate: date | None = None


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: str
    sku: str
    slug: str
    name: str
    description: str
    priceAmount: int = Field(validation_alias="price_amount")
    compareAtAmount: int | None = Field(default=None, validation_alias="compare_at_amount")
    currency: str
    availability: str
    availabilityStatus: str | None = Field(default=None, validation_alias="availability_status")
    variantId: str | None = None
    categoryId: str | None = None
    categorySlug: str | None = None
    brandId: str | None = None
    brandName: str | None = None
    makerName: str | None = None
    makerSlug: str | None = None
    makerStory: str | None = None
    makerPhilosophy: str | None = None
    makerProcess: str | None = None
    makerLocation: str | None = None
    makerSpecialties: list[str] = Field(default_factory=list)
    materials: str | None = None
    weightGrams: int | None = None
    editionCount: int | None = None
    estimatedDeliveryDate: date | None = None
    onlyAtPonyo: bool = False
    reservationsOpen: bool = False
    reservationTarget: int | None = None
    reservationDeadline: date | None = None
    productionStatus: str = "collecting"
    shippingCountries: list[str] | None = None
    images: list[dict[str, str]] = Field(default_factory=list)
    galleryImages: list[dict[str, str]] = Field(default_factory=list)
    categoryName: str = Field(validation_alias="category_name")
    productType: str | None = Field(default=None, validation_alias="product_type")
    supplierName: str = Field(validation_alias="supplier_name")
    image: str = Field(validation_alias="image_url")
    imageAlt: str = Field(validation_alias="image_alt")
    tags: list[str] = Field(default_factory=list)
    sizeTier: str | None = Field(default=None, validation_alias="size_tier")
    dimensions: str | None = None
    dispatchTime: str | None = Field(default=None, validation_alias="dispatch_time")
    variants: list[VariantOut] = Field(default_factory=list)


class ProductListOut(BaseModel):
    data: list[ProductOut]
    page: int
    limit: int
    total: int


class TranslationEntry(BaseModel):
    key: str = Field(min_length=1, max_length=160)
    text: str = Field(min_length=1, max_length=500)


class TranslationBatchRequest(BaseModel):
    locale: str = Field(min_length=2, max_length=12)
    entries: list[TranslationEntry] = Field(min_length=1, max_length=24)


class AuthCredentials(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class AdminAccountCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    firstName: str = Field(min_length=1, max_length=120)
    lastName: str = Field(default="", max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, password: str) -> str:
        if not any(character.isdigit() for character in password):
            raise ValueError("Password must include at least one number.")
        if not any(not character.isalnum() for character in password):
            raise ValueError("Password must include at least one special character.")
        return password


class AdminAccountUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    firstName: str = Field(min_length=1, max_length=120)
    lastName: str = Field(default="", max_length=120)
    email: EmailStr
    password: str | None = Field(default=None, min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, password: str | None) -> str | None:
        if password is None:
            return None
        if not any(character.isdigit() for character in password):
            raise ValueError("Password must include at least one number.")
        if not any(not character.isalnum() for character in password):
            raise ValueError("Password must include at least one special character.")
        return password


class AdminEmailReplyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    idempotencyKey: UUID
    body: str = Field(min_length=1, max_length=5000)


class AdminEmailThreadArchiveRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    archived: bool


class AdminNewsletterCampaignRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    idempotencyKey: UUID
    subject: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=10000)

    @field_validator("subject")
    @classmethod
    def normalize_subject(cls, subject: str) -> str:
        normalized = " ".join(subject.split())
        if not normalized:
            raise ValueError("Newsletter subject is required.")
        return normalized


class NewsletterUnsubscribeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    token: str = Field(min_length=20, max_length=4096)


class RegisterRequest(AuthCredentials):
    firstName: str = Field(min_length=1, max_length=120)
    lastName: str = Field(default="", max_length=120)
    marketingOptIn: bool = False

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, password: str) -> str:
        if not any(character.isdigit() for character in password):
            raise ValueError("Password must include at least one number.")
        if not any(not character.isalnum() for character in password):
            raise ValueError("Password must include at least one special character.")
        return password


class CustomerOut(BaseModel):
    id: UUID
    firstName: str
    lastName: str
    email: EmailStr
    role: Literal["customer", "supplier", "admin"] = "customer"


class CustomerProfileOut(CustomerOut):
    pass


class CustomerProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    firstName: str = Field(min_length=1, max_length=120)
    lastName: str = Field(default="", max_length=120)


class CustomerAddressInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    firstName: str = Field(min_length=1, max_length=120)
    lastName: str = Field(min_length=1, max_length=120)
    address1: str = Field(min_length=1, max_length=240)
    address2: str = Field(default="", max_length=240)
    city: str = Field(min_length=1, max_length=120)
    region: str = Field(default="", max_length=120)
    postalCode: str = Field(min_length=1, max_length=40)
    countryCode: str = Field(min_length=2, max_length=2)
    phone: str = Field(default="", max_length=40)
    isDefault: bool = False


class CustomerAddressOut(CustomerAddressInput):
    id: UUID


class WishlistUpdate(BaseModel):
    productSlugs: list[str] = Field(default_factory=list, max_length=200)


class ProductReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    title: str = Field(default="", max_length=140)
    body: str = Field(default="", max_length=3000)
    photos: list[str] = Field(default_factory=list, max_length=4)

    @field_validator("photos")
    @classmethod
    def validate_photos(cls, photos: list[str]) -> list[str]:
        for photo in photos:
            if len(photo) > 550_000 or not photo.startswith("data:image/jpeg;base64,"):
                raise ValueError("Review photos must be optimized JPEG images under 400 KB each.")
            try:
                image_bytes = base64.b64decode(photo.partition(",")[2], validate=True)
            except (binascii.Error, ValueError):
                raise ValueError("One of the review photos is invalid.") from None
            if len(image_bytes) > 400_000 or not image_bytes.startswith(b"\xff\xd8\xff"):
                raise ValueError("Review photos must be valid JPEG images under 400 KB each.")
        return photos


class ProductReservationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    email: EmailStr
    country: str = Field(min_length=2, max_length=100)


class ProductInterestRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    email: EmailStr
    country: str = Field(min_length=2, max_length=100)


class ProductPreorderReminderRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    email: EmailStr


class ProductPreorderReminderUnsubscribeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    token: str = Field(min_length=1, max_length=4096)


class MakerApplicationFields(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    makerName: str = Field(min_length=1, max_length=180)
    contactPerson: str = Field(min_length=1, max_length=160)
    email: EmailStr
    country: str = Field(min_length=2, max_length=100)
    city: str = Field(min_length=1, max_length=120)
    website: AnyHttpUrl | None = Field(default=None, max_length=500)
    socialMedia: AnyHttpUrl | None = Field(default=None, max_length=500)
    productUrl: AnyHttpUrl = Field(max_length=500)
    productDescription: str = Field(min_length=20, max_length=4000)
    provenDesireEvidence: str = Field(min_length=10, max_length=2000)
    materials: str = Field(min_length=2, max_length=2000)
    priceRange: str = Field(min_length=1, max_length=160)
    ponyoExclusivity: str = Field(min_length=10, max_length=2000)

    @field_validator("priceRange")
    @classmethod
    def validate_price_range(cls, value: str) -> str:
        amount = r"(?:[1-9]\d{0,14}|[1-9]\d{0,2}(?:,\d{3})+)"
        match = re.fullmatch(rf"(JPY|KRW)\s+({amount})[–-]({amount})", value)
        if match is None:
            raise ValueError("Choose JPY or KRW and enter whole-number minimum and maximum prices.")
        minimum, maximum = (int(price.replace(",", "")) for price in match.groups()[1:])
        if minimum > maximum:
            raise ValueError("The maximum price must be greater than or equal to the minimum price.")
        return value


class MakerApplicationCreate(MakerApplicationFields):
    productPhotos: list[str] = Field(min_length=1, max_length=3)

    @field_validator("productPhotos")
    @classmethod
    def validate_product_photos(cls, photos: list[str]) -> list[str]:
        for photo in photos:
            try:
                prefix, application_id, filename = photo.split("/")
                UUID(application_id)
                UUID(filename.removesuffix(".jpg"))
            except (ValueError, AttributeError):
                raise ValueError("Product photo references must point to stored maker-application JPEGs.") from None
            if prefix != "maker-applications" or not filename.endswith(".jpg"):
                raise ValueError("Product photo references must point to stored maker-application JPEGs.")
        return photos


class ProductWaitlistRequest(BaseModel):
    email: EmailStr
    firstName: str = Field(default="", max_length=120)


class CustomerEnvelope(BaseModel):
    customer: CustomerOut


class PasswordResetRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr


class PasswordResetConfirm(BaseModel):
    model_config = ConfigDict(extra="forbid")

    token: str = Field(min_length=32, max_length=128)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, password: str) -> str:
        if not any(character.isdigit() for character in password):
            raise ValueError("Password must include at least one number.")
        if not any(not character.isalnum() for character in password):
            raise ValueError("Password must include at least one special character.")
        return password


class EmailVerificationConfirm(BaseModel):
    token: str = Field(min_length=32, max_length=128)


class AcceptedOut(BaseModel):
    accepted: bool = True


class OrderItemOut(BaseModel):
    id: str
    name: str
    image: str
    imageAlt: str = ""
    maker: str = "Ponyo"
    quantity: int
    unitPrice: int
    currency: str


class OrderOut(BaseModel):
    id: UUID
    orderNumber: str
    createdAt: datetime
    status: str
    paymentStatus: str
    fulfillmentStatus: str
    customerEmail: EmailStr
    deliveryAddress: str
    trackingNumber: str | None = None
    trackingCarrier: str | None = None
    totalAmount: int
    currency: str
    items: list[OrderItemOut]


class CheckoutAddress(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    firstName: str = Field(min_length=1, max_length=120)
    lastName: str = Field(min_length=1, max_length=120)
    address1: str = Field(min_length=1, max_length=240)
    address2: str = Field(default="", max_length=240)
    region: str = Field(min_length=1, max_length=120)
    city: str = Field(min_length=1, max_length=120)
    postalCode: str = Field(min_length=1, max_length=40)
    countryCode: str = Field(min_length=2, max_length=2)
    phone: str = Field(min_length=1, max_length=40)

    @field_validator("countryCode")
    @classmethod
    def normalize_country_code(cls, value: str) -> str:
        value = value.upper()
        if value not in {"JP", "KR", "US", "GB", "AU", "CA"}:
            raise ValueError("Shipping is not available for the selected country yet.")
        return value

    @field_validator("phone")
    @classmethod
    def validate_phone_format(cls, value: str) -> str:
        digits = re.sub(r"\D", "", value)
        if not re.fullmatch(r"\+?[\d\s().-]{7,30}", value) or not 7 <= len(digits) <= 15:
            raise ValueError("Enter a valid phone number, including its country code when possible.")
        return value

    @model_validator(mode="after")
    def validate_postal_code(self):
        patterns = {
            "JP": r"\d{3}-?\d{4}",
            "KR": r"\d{5}",
            "US": r"\d{5}(?:-\d{4})?",
            "GB": r"(?:GIR 0AA|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})",
            "AU": r"\d{4}",
            "CA": r"[A-Z]\d[A-Z][ -]?\d[A-Z]\d",
        }
        if not re.fullmatch(patterns[self.countryCode], self.postalCode, re.IGNORECASE):
            raise ValueError("Enter a valid postal code for the selected country.")
        return self


class CheckoutItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    variantId: UUID
    quantity: int = Field(gt=0, le=99, strict=True)
    expectedPriceAmount: int | None = Field(default=None, ge=0, strict=True)
    expectedCurrency: str | None = Field(default=None, min_length=3, max_length=3)


class CheckoutSessionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    idempotencyKey: UUID | None = None
    email: EmailStr
    shippingAddress: CheckoutAddress
    shippingMethod: str = Field(min_length=1, max_length=64)
    paymentMethod: Literal["card", "paypal", "apple_pay"]
    currency: str = Field(default="JPY", min_length=3, max_length=3)
    items: list[CheckoutItem] = Field(min_length=1, max_length=100)
    successUrl: str
    cancelUrl: str
    couponCode: str | None = Field(default=None, max_length=64)
    expectedTotalAmount: int | None = Field(default=None, ge=0, strict=True)


class OrderCancellationRequest(BaseModel):
    reason: str = Field(default="", max_length=500)


class OrderStatusUpdateRequest(BaseModel):
    status: Literal["shipped", "delivered", "completed"]
    trackingNumber: str | None = Field(default=None, min_length=1, max_length=120)
    trackingCarrier: str | None = Field(default=None, min_length=1, max_length=120)


class ShipmentItemInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    orderItemId: UUID
    quantity: int = Field(gt=0, le=99, strict=True)


class ShipmentCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    carrier: str = Field(min_length=1, max_length=120)
    trackingNumber: str = Field(min_length=1, max_length=180)
    trackingUrl: str | None = Field(default=None, max_length=1000)
    estimatedDeliveryAt: datetime | None = None
    items: list[ShipmentItemInput] = Field(min_length=1, max_length=100)

    @field_validator("trackingUrl")
    @classmethod
    def validate_tracking_url(cls, value: str | None) -> str | None:
        if value is not None:
            from urllib.parse import urlparse

            parsed = urlparse(value)
            if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
                raise ValueError("Tracking URL must be a valid HTTPS URL without embedded credentials.")
        return value


class ShipmentStatusUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["in_transit", "out_for_delivery", "delivered", "exception", "returned"]
    eventId: UUID
    occurredAt: datetime | None = None
    note: str | None = Field(default=None, max_length=500)


class PaymentCaptureRequest(BaseModel):
    # Full capture only: partial captures would need explicit order repricing/fulfillment rules.
    idempotencyKey: UUID


class PaymentRefundRequest(BaseModel):
    idempotencyKey: UUID
    amount: int = Field(gt=0, strict=True)
    reason: Literal["duplicate", "fraudulent", "requested_by_customer"] = "requested_by_customer"


class SupplierDecisionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    eventId: UUID
    decision: Literal["confirmed", "rejected"]
    supplierOrderId: str | None = Field(default=None, min_length=1, max_length=180)
    reason: str | None = Field(default=None, max_length=500)


class SupplierAccountRequest(BaseModel):
    customerId: UUID


class AdminProductPublicationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    published: bool


class AdminProductCheckoutRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    enabled: bool


class AdminProductCategoryRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    categoryId: UUID


class AdminProductReservationSettings(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reservationsOpen: bool
    reservationTarget: int | None = Field(default=None, gt=0, strict=True)
    reservationDeadline: date | None = None

    @model_validator(mode="after")
    def deadline_requires_target(self):
        if self.reservationDeadline is not None and self.reservationTarget is None:
            raise ValueError("A reservation deadline requires a target.")
        return self


class AdminProductProductionApprovalRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirmMakerReady: bool


class AdminSupplierOfferChangeDecision(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    decision: Literal["approve", "reject"]
    isPrimary: bool = False
    note: str | None = Field(default=None, max_length=500)


class AdminProductProofRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    materials: str | None = Field(default=None, max_length=3000)
    weightGrams: int | None = Field(default=None, ge=0, strict=True)
    editionCount: int | None = Field(default=None, gt=0, strict=True)
    estimatedDeliveryDate: date | None = None
    onlyAtPonyo: bool | None = None
    shippingCountries: list[str] | None = Field(default=None, max_length=len(SUPPORTED_SHIPPING_COUNTRIES))

    @field_validator("shippingCountries")
    @classmethod
    def validate_shipping_countries(cls, countries: list[str] | None) -> list[str] | None:
        if countries is None:
            return None
        normalized = [country.strip().upper() for country in countries]
        if len(set(normalized)) != len(normalized):
            raise ValueError("Shipping destinations must not contain duplicates.")
        if any(country not in SUPPORTED_SHIPPING_COUNTRIES for country in normalized):
            raise ValueError("Choose only countries supported by checkout.")
        return normalized


class AdminProductVariantGroupMember(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    productId: UUID
    options: dict[str, str] = Field(default_factory=dict)

    @field_validator("options")
    @classmethod
    def validate_variant_options(cls, options: dict[str, str]) -> dict[str, str]:
        if len(options) > 4:
            raise ValueError("A variant may have no more than four options.")
        normalized: dict[str, str] = {}
        for name, value in options.items():
            key = name.strip().casefold()
            content = value.strip()
            if key not in {"color", "colour", "size"}:
                raise ValueError("Only color and size variant options can be grouped.")
            if not content or len(content) > 80:
                raise ValueError("Variant option values must contain 1 to 80 characters.")
            canonical_key = "Size" if key == "size" else "Color"
            if canonical_key in normalized:
                raise ValueError("Each variant option may be provided only once.")
            normalized[canonical_key] = content
        return normalized


class AdminProductVariantGroupRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    members: list[AdminProductVariantGroupMember] = Field(min_length=2, max_length=30)

    @model_validator(mode="after")
    def require_unique_products(self):
        product_ids = [member.productId for member in self.members]
        if len(set(product_ids)) != len(product_ids):
            raise ValueError("A product may appear only once in a variant group.")
        return self


class AdminBrandProfileRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    profileImageUrl: AnyHttpUrl | None = None
    makerStory: str | None = Field(default=None, max_length=4000)
    philosophy: str | None = Field(default=None, max_length=3000)
    process: str | None = Field(default=None, max_length=3000)
    location: str | None = Field(default=None, max_length=180)
    specialties: list[str] | None = Field(default=None, max_length=20)
    website: AnyHttpUrl | None = None
    socialMedia: AnyHttpUrl | None = None


class AdminMakerApplicationStatusRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["pending", "reviewing", "accepted", "declined"]


class MakerOnboardingSubmit(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    brandStory: str = Field(min_length=20, max_length=4000)
    philosophy: str = Field(min_length=10, max_length=3000)
    process: str = Field(min_length=10, max_length=3000)
    specialties: list[str] = Field(min_length=1, max_length=20)
    productCategories: list[str] = Field(min_length=1, max_length=10)
    productionCapacity: int = Field(gt=0, strict=True)
    shippingMethod: str = Field(min_length=5, max_length=500)
    shippingResponsibility: Literal["maker", "ponyo", "shared"]
    returnPolicy: str = Field(min_length=10, max_length=3000)
    exclusivityTerms: str = Field(min_length=10, max_length=3000)
    acceptTerms: Literal[True]


class SupplierInvitationAccept(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    token: str = Field(min_length=32, max_length=200)
    firstName: str = Field(min_length=1, max_length=120)
    lastName: str = Field(default="", max_length=120)
    password: str | None = Field(default=None, min_length=8, max_length=128)


class SupplierProductSubmissionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    categoryId: UUID
    name: str = Field(min_length=2, max_length=240)
    description: str = Field(min_length=20, max_length=5000)
    materials: str = Field(min_length=2, max_length=2000)
    currency: str = Field(min_length=3, max_length=3, pattern="^[A-Z]{3}$")
    costAmount: int = Field(gt=0, strict=True)
    productionCapacity: int = Field(ge=0, strict=True)
    minimumOrderQuantity: int = Field(gt=0, strict=True)
    leadTimeDays: int = Field(ge=0, strict=True)
    productType: str | None = Field(default=None, max_length=100)
    sizeTier: str | None = Field(default=None, max_length=40)
    dimensions: str | None = Field(default=None, max_length=80)

    @field_validator("sizeTier", mode="before")
    @classmethod
    def empty_size_tier_is_unset(cls, value: object) -> object:
        return None if isinstance(value, str) and not value.strip() else value

    @field_validator("sizeTier")
    @classmethod
    def validate_size_tier(cls, value: str | None) -> str | None:
        if value is not None and value not in PRODUCT_SIZE_TIERS:
            raise ValueError(f"sizeTier must be one of: {', '.join(PRODUCT_SIZE_TIERS)}.")
        return value


class AdminOnboardingDecision(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    decision: Literal["approve", "reject"]
    note: str | None = Field(default=None, max_length=1000)


class AdminProductSubmissionDecision(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    decision: Literal["approve", "reject"]
    note: str | None = Field(default=None, max_length=1000)


class AdminSupplierProductDraftUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=2, max_length=240)
    description: str = Field(min_length=20, max_length=5000)
    categoryId: UUID
    materials: str = Field(min_length=2, max_length=3000)
    currency: Literal["JPY", "USD", "EUR", "GBP", "KRW", "IDR"]
    costAmount: int = Field(gt=0, strict=True)
    retailPriceAmount: int = Field(gt=0, strict=True)
    productionCapacity: int = Field(ge=0, strict=True)
    minimumOrderQuantity: int = Field(gt=0, strict=True)
    leadTimeDays: int = Field(ge=0, strict=True)
    productType: str | None = Field(default=None, max_length=100)
    sizeTier: Literal["Small", "Medium", "Large", "XL"] | None = None
    dimensions: str | None = Field(default=None, max_length=80)
    imageAlt: str = Field(min_length=2, max_length=500)
    weightGrams: int | None = Field(default=None, ge=0, strict=True)
    editionCount: int | None = Field(default=None, gt=0, strict=True)
    estimatedDeliveryDate: date | None = None
    onlyAtPonyo: bool
    shippingCountries: list[str] | None = Field(default=None, max_length=len(SUPPORTED_SHIPPING_COUNTRIES))
    galleryImageIndexes: list[int] = Field(default_factory=list, max_length=4)

    @field_validator("shippingCountries")
    @classmethod
    def validate_shipping_countries(cls, countries: list[str] | None) -> list[str] | None:
        if countries is None:
            return None
        normalized = [country.strip().upper() for country in countries]
        if len(set(normalized)) != len(normalized):
            raise ValueError("Shipping destinations must not contain duplicates.")
        if any(country not in SUPPORTED_SHIPPING_COUNTRIES for country in normalized):
            raise ValueError("Choose only countries supported by checkout.")
        return normalized

    @field_validator("galleryImageIndexes")
    @classmethod
    def validate_gallery_indexes(cls, indexes: list[int]) -> list[int]:
        if any(index < 0 for index in indexes) or len(indexes) != len(set(indexes)):
            raise ValueError("Gallery image selections must be unique non-negative indexes.")
        return indexes


class AdminSupplierStatusRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    active: bool


class SupplierOfferUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    productionCapacity: int = Field(ge=0, strict=True)
    costAmount: int = Field(ge=0, strict=True)
    minimumOrderQuantity: int = Field(gt=0, strict=True)
    leadTimeDays: int = Field(ge=0, strict=True)


class CheckoutSessionOut(BaseModel):
    checkoutUrl: str
    orderId: UUID
    expiresAt: datetime


class CheckoutReceiptOut(BaseModel):
    orderId: UUID
    orderNumber: str
    status: str
    paymentStatus: str
    fulfillmentStatus: str
    totalAmount: int
    currency: str


class NewsletterRequest(BaseModel):
    email: EmailStr


class ContactRequest(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    email: EmailStr
    message: str = Field(min_length=1, max_length=5000)
    requestType: str | None = Field(default=None, max_length=80)
