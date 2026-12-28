from decimal import Decimal
import graphene
from graphene_django import DjangoObjectType
from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.signing import TimestampSigner, BadSignature, SignatureExpired
from django.db import transaction
from django.db.models import F, Sum
from django.utils.dateparse import parse_datetime
from django.utils.text import slugify
import math
from .models import (
    Category,
    Product,
    Order,
    Review,
    DashboardMenu,
    ShopMeta,
    Attribute,
    ProductType as ProductTypeModel,
    ProductVariant,
    Wishlist,
    Collection,
    Coupon,
    CustomerProfile,
    Cart,
    CartItem,
    StaticPage,
)

signer = TimestampSigner()
User = get_user_model()
ALLOWED_ORDER_STATUSES = {"Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"}


def get_client_ip(info):
    req = info.context
    xff = req.META.get("HTTP_X_FORWARDED_FOR")
    if xff:
        return xff.split(",")[0].strip()
    return req.META.get("REMOTE_ADDR", "unknown")


def check_rate_limit(info, scope, limit=10, window_seconds=60):
    key = f"rl:{scope}:{get_client_ip(info)}"
    if cache.add(key, 1, timeout=window_seconds):
        return
    try:
        count = cache.incr(key)
    except ValueError:
        cache.set(key, 1, timeout=window_seconds)
        return
    if count > limit:
        raise Exception("Too many requests. Please wait a moment and try again.")


class DisableIntrospectionMiddleware:
    def resolve(self, next, root, info, **args):
        if not settings.DEBUG and info.field_name in ("__schema", "__type"):
            raise Exception("GraphQL introspection is disabled in production.")
        return next(root, info, **args)


# Helper function called FIRST inside admin-only resolvers/mutations.
# `info.context` is the Django HttpRequest (containing headers like Authorization).
def get_admin_user(info):
    auth = info.context.META.get("HTTP_AUTHORIZATION", "")
    if not auth.startswith("Bearer "):
        raise Exception("Admin login required")
    token = auth.split(" ", 1)[1]
    try:
        # Unsign the token and check it is not older than 24 hours (86400s)
        user_id = signer.unsign(token, max_age=86400)
        user = User.objects.get(pk=user_id, is_staff=True)
        return user
    except (BadSignature, SignatureExpired, User.DoesNotExist):
        raise Exception("Invalid or expired token")

def get_current_user(info):
    auth = info.context.META.get("HTTP_AUTHORIZATION", "")
    if not auth.startswith("Bearer "):
        return None
    try:
        user_id = signer.unsign(auth.split(" ", 1)[1], max_age=86400 * 7)
        return User.objects.get(pk=user_id)
    except (BadSignature, SignatureExpired, User.DoesNotExist):
        return None

def require_menu_access(info, menu_key):
    user = get_admin_user(info)
    if not user.is_superuser and not user.dashboard_menus.filter(key=menu_key).exists():
        raise Exception(f"Access denied: missing '{menu_key}' permission")
    return user


# ====================================================================
# TYPES (Step 4 of a Query: shapes database rows into GraphQL JSON)
# ====================================================================
class ProductType(DjangoObjectType):
    class Meta:
        model = Product
        fields = ("id", "name", "description", "price", "compare_at_price", "size", "stock","image_url","gallery_images","category", "reviews","product_type","variants")


class OrderType(DjangoObjectType):
    class Meta:
        model = Order
        fields = ("id", "product", "customer_name","phone","shipping_address","city","pincode", "coupon_code", "discount_amount", "final_price", "tracking_number", "courier_name", "status", "created_at")

class CategoryType(DjangoObjectType):
    class Meta:
        model=Category
        fields=("id","name")

class ReviewType(DjangoObjectType):
    class Meta:
        model=Review
        fields=("id","author_name","rating","comment","created_at")

class StatsType(graphene.ObjectType):
    total_products=graphene.Int()
    total_orders=graphene.Int()
    total_revenue=graphene.Float()

class PaginatedProductsType(graphene.ObjectType):
    items = graphene.List(ProductType)
    total_count = graphene.Int()
    page = graphene.Int()
    total_pages = graphene.Int()
    has_next = graphene.Boolean()
    has_prev = graphene.Boolean()

class UserType(DjangoObjectType):
    class Meta:
        model = User
        fields = ("id", "username", "is_superuser")


class DashboardMenuType(DjangoObjectType):
    children = graphene.List(lambda: DashboardMenuType)

    class Meta:
        model=DashboardMenu
        fields=("id","key","label","route","icon","order","allowed_users")

    def resolve_children(self,info):
        user=get_admin_user(info)
        qs = self.children.order_by("order")
        if user.is_superuser:
            return qs
        return qs.filter(allowed_users=user)

class ShopMetaType(DjangoObjectType):
    class Meta:
        model=ShopMeta
        fields=("id","key","value","is_private","updated_at")

# 2. Define GraphQL Types so Django rows can be converted to JSON
class AttributeType(DjangoObjectType):
    class Meta:
        model=Attribute
        fields = ("id","name")

# Named `ProductTypeNode` because `ProductType` is already used by Django's Product model!

class ProductTypeNode(DjangoObjectType):
    class Meta:
        model = ProductTypeModel
        fields = ("id", "name", "attributes")

class ProductVariantType(DjangoObjectType):
    class Meta:
        model = ProductVariant 
        fields = ("id","sku","price","stock","attributes")


class WishlistType(DjangoObjectType):
    class Meta:
        model=Wishlist
        fields=("id","product","created_at")


class CollectionType(DjangoObjectType):
    class Meta:
        model=Collection
        fields=(
            "id",
            "name",
            "slug",
            "description",
            "image_url",
            "is_active",
            "products",
            "created_at",
        )


class CouponType(DjangoObjectType):
    class Meta:
        model = Coupon
        fields = (
            "id",
            "code",
            "discount_percent",
            "min_order_amount",
            "max_uses",
            "used_count",
            "active",
            "expires_at",
        )


class CouponValidationType(graphene.ObjectType):
    valid = graphene.Boolean()
    message = graphene.String()
    code = graphene.String()
    discount_percent = graphene.Int()
    discount_amount = graphene.Float()
    final_total = graphene.Float()


class CustomerProfileType(DjangoObjectType):
    class Meta:
        model = CustomerProfile
        fields = ("id", "full_name", "phone", "shipping_address", "city", "pincode", "updated_at")

class CartItemType(DjangoObjectType):
    class Meta:
        model = CartItem
        fields = ("id","product","variant_label","quantity")

class CartType(DjangoObjectType):
    subtotal = graphene.Float()
    total_items = graphene.Int()
    customer_username = graphene.String()

    class Meta:
        model = Cart
        fields = ("id","items","updated_at")
    
    def resolve_customer_username(self,info):
        return self.user.username

    def resolve_subtotal(self,info):
        return float(
            sum(item.product.price*item.quantity for item in self.items.select_related("product"))
        )
    
    def resolve_total_items(self, info):
        return sum(item.quantity for item in self.items.all())


class StaticPageType(DjangoObjectType):
    class Meta:
        model = StaticPage
        fields = (
            "id",
            "title",
            "slug",
            "image_url",
            "sections",
            "show_in_footer",
            "is_published",
            "created_at",
            "updated_at",
        )


# ====================================================================
# QUERIES (Read-only: called when Next.js sends `{ products ... }`)
# ====================================================================
class Query(graphene.ObjectType):
    # Allow `products` to optionally receive `search` and `size` from the 
    categories=graphene.List(CategoryType)
    stats = graphene.Field(StatsType)
    my_menus = graphene.List(DashboardMenuType)
    all_menus=graphene.List(DashboardMenuType)
    staff_users=graphene.List(UserType)
    shop_meta = graphene.List(
        ShopMetaType,
        keys=graphene.List(graphene.String, required=False),
        include_private=graphene.Boolean(required=False),
    )
    static_pages = graphene.List(
        StaticPageType, include_unpublished=graphene.Boolean(required=False)
    )
    static_page = graphene.Field(StaticPageType, slug=graphene.String(required=True))

    def resolve_static_pages(root, info, include_unpublished=False):
        if include_unpublished:
            require_menu_access(info, "pages")
            return StaticPage.objects.order_by("title")
        return StaticPage.objects.filter(is_published=True).order_by("title")

    def resolve_static_page(root, info, slug):
        return StaticPage.objects.filter(slug=slug, is_published=True).first()

    products = graphene.List(
        ProductType,
        search=graphene.String(required=False),
        size=graphene.String(required=False),
        category=graphene.String(required=False),
        sort=graphene.String(required=False),
    )
    # Expose `product(id: ID!)` so /products/[id] can fetch one item
    product = graphene.Field(ProductType, id=graphene.ID(required=True))

    orders = graphene.List(OrderType)
    coupons = graphene.List(CouponType)
    my_profile = graphene.Field(CustomerProfileType)
    validate_coupon = graphene.Field(
        CouponValidationType,
        code=graphene.String(required=True),
        subtotal=graphene.Float(required=True),
    )

    def resolve_my_profile(root, info):
        user = get_current_user(info)
        if not user:
            raise Exception("Please log in to view your profile")
        profile, _ = CustomerProfile.objects.get_or_create(
            user=user,
            defaults={"full_name": user.username},
        )
        return profile

    def resolve_coupons(root, info):
        require_menu_access(info, "coupons")
        return Coupon.objects.order_by("-id")

    def resolve_validate_coupon(root, info, code, subtotal):
        check_rate_limit(info, "validate_coupon", limit=15, window_seconds=60)
        clean_code = code.strip().upper()
        sub = Decimal(str(subtotal))
        coupon = Coupon.objects.filter(code=clean_code).first()
        if not coupon:
            return CouponValidationType(
                valid=False,
                message="Invalid coupon code",
                code=clean_code,
                discount_percent=0,
                discount_amount=0.0,
                final_total=float(sub),
            )
        ok, msg = coupon.is_valid_for(sub)
        if not ok:
            return CouponValidationType(
                valid=False,
                message=msg,
                code=clean_code,
                discount_percent=0,
                discount_amount=0.0,
                final_total=float(sub),
            )
        discount = (sub * Decimal(coupon.discount_percent) / Decimal("100")).quantize(Decimal("0.01"))
        final_total = max(Decimal("0.00"), sub - discount)
        return CouponValidationType(
            valid=True,
            message=f"{coupon.discount_percent}% discount applied",
            code=coupon.code,
            discount_percent=coupon.discount_percent,
            discount_amount=float(discount),
            final_total=float(final_total),
        )

    def resolve_shop_meta(root,info,keys=None,include_private=False):
        if include_private:
            require_menu_access(info,"shop-meta")
            qs= ShopMeta.objects.all()
        else:
            qs=ShopMeta.objects.filter(is_private=False)

        if keys:
            qs=qs.filter(key__in=keys)
        return qs.order_by("key")

    def resolve_categories(root,info):
        return Category.objects.all()

    # Runs FIRST when `{ products { ... } }` is requested
    def resolve_products(root, info, search=None, size=None, category=None,sort=None):
        qs = Product.objects.select_related("category").all()  # Start with all products (doesn't hit DB yet)
        if search:
            qs = qs.filter(name__icontains=search)  # SQL LIKE '%search%' (case-insensitive)
        if size:
            qs = qs.filter(size__iexact=size)  # SQL = 'size' (case-insensitive)
        if category:
            qs=qs.filter(category__name__iexact=category)
        if sort=="price_asc":
            qs=qs.order_by("price")
        elif sort=="price_desc":
            qs=qs.order_by("-price")
        else:
            qs=qs.order_by("-id")
        return qs  # Executes the filtered query on SQLite and returns matches

    # Runs when Next.js queries `product(id: ...)`
    def resolve_product(root, info, id):
        return Product.objects.get(pk=id)

    # Runs FIRST when `{ orders { ... } }` is requested
    def resolve_orders(root, info):
        require_menu_access(info, "orders")
        return Order.objects.select_related("product").all()
    
    my_orders = graphene.List(OrderType, customer_name=graphene.String(required=False))

    def resolve_my_orders(root, info, customer_name=None):
        user = get_current_user(info)
        if not user:
            return []
        return Order.objects.select_related("product").filter(user=user).order_by("-created_at")
    
    def resolve_stats(root,info):
        get_admin_user(info)
        total_products=Product.objects.count()
        total_orders=Order.objects.count()
        total_revenue=Order.objects.exclude(status="Cancelled").aggregate(total=Sum("product__price"))["total"] or 0

        return StatsType(
            total_products=total_products,
            total_orders=total_orders,
            total_revenue=float(total_revenue),
        )

    def resolve_my_menus(root,info):
        user=get_admin_user(info)
        qs = DashboardMenu.objects.filter(parent__isnull=True).order_by("order")
        if user.is_superuser:
            return qs
        return qs.filter(allowed_users=user)
    
    def resolve_all_menus(root,info):
        user=get_admin_user(info)
        if not user.is_superuser:
            raise Exception("Superuser required")
        return DashboardMenu.objects.prefetch_related("allowed_users").order_by("order")

    def resolve_staff_users(root,info):
        user=get_admin_user(info)
        if not user.is_superuser:
            raise Exception("Superuser required")
        return User.objects.filter(is_staff=True,is_superuser=False)

    def resolve_shop_meta(root, info, keys=None, include_private=False):
        if include_private:
            require_menu_access(info, "shop-meta")
            qs = ShopMeta.objects.all()
        else:
            qs = ShopMeta.objects.filter(is_private=False)
        if keys:
            qs = qs.filter(key__in=keys)
        return qs.order_by("key")

    my_wishlist = graphene.List(WishlistType)

    my_cart = graphene.Field(CartType)
    low_stock_products = graphene.List(
        ProductType, threshold=graphene.Int(required=False)
    )
    active_carts = graphene.List(CartType)

    def resolve_low_stock_products(root, info, threshold=5):
        get_admin_user(info)
        limit = max(1, min(int(threshold or 5), 50))
        return Product.objects.filter(stock__lt=limit).order_by("stock", "id")

    def resolve_active_carts(root, info):
        get_admin_user(info)
        return (
            Cart.objects.select_related("user")
            .prefetch_related("items__product")
            .filter(items__isnull=False)
            .distinct()
            .order_by("-updated_at")[:10]
        )
    
    def resolve_my_cart(root,info):
        user = get_current_user(info)
        if not user:
            return None
        cart,_ = Cart.objects.get_or_create(user=user)
        return cart

    def resolve_my_wishlist(root,info):
        user=get_current_user(info)
        if not user:
            return []
        return Wishlist.objects.select_related("product").filter(user=user).order_by("-created_at")

    collections = graphene.List(
        CollectionType, include_inactive=graphene.Boolean(required=False)
    )
    collection = graphene.Field(
        CollectionType, slug=graphene.String(required=True)
    )

    def resolve_collections(root, info, include_inactive=False):
        qs = Collection.objects.prefetch_related("products").order_by("-created_at")
        if include_inactive:
            get_admin_user(info)
            return qs
        return qs.filter(is_active=True)

    def resolve_collection(root, info, slug):
        return (
            Collection.objects.prefetch_related("products")
            .filter(slug=slug, is_active=True)
            .first()
        )

    collection_products = graphene.List(
        ProductType,
        slug=graphene.String(required=True),
        search=graphene.String(required=False),
        size=graphene.String(required=False),
        category=graphene.String(required=False),
        min_price=graphene.Float(required=False),
        max_price=graphene.Float(required=False),
        in_stock_only=graphene.Boolean(required=False),
        sort=graphene.String(required=False),
    )

    def resolve_collection_products(
        root,
        info,
        slug,
        search=None,
        size=None,
        category=None,
        min_price=None,
        max_price=None,
        in_stock_only=False,
        sort=None,
    ):
        if slug == "all":
            qs = Product.objects.select_related("category").all()
        else:
            col = Collection.objects.filter(slug=slug, is_active=True).first()
            if not col:
                return []
            qs = col.products.select_related("category").all()

        if search:
            qs = qs.filter(name__icontains=search)
        if size:
            qs = qs.filter(size__iexact=size)
        if category:
            qs = qs.filter(category__name__iexact=category)
        if min_price is not None:
            qs = qs.filter(price__gte=Decimal(str(min_price)))
        if max_price is not None:
            qs = qs.filter(price__lte=Decimal(str(max_price)))
        if min_discount is not None and min_discount > 0:
            safe_discount = min(int(min_discount), 95)
            multiplier = (Decimal("100") - Decimal(safe_discount)) / Decimal("100")
            qs = qs.filter(
                compare_at_price__isnull=False,
                compare_at_price__gt=0,
            ).filter(
                compare_at_price__gt=F("price"),
                price__lte=F("compare_at_price") * multiplier,
            )
        if in_stock_only:
            qs = qs.filter(stock__gt=0)

        if sort == "price_asc":
            qs = qs.order_by("price")
        elif sort == "price_desc":
            qs = qs.order_by("-price")
        else:
            qs = qs.order_by("-id")

        return qs

    paginated_collection_products = graphene.Field(
        PaginatedProductsType,
        slug=graphene.String(required=True),
        search=graphene.String(required=False),
        size=graphene.String(required=False),
        category=graphene.String(required=False),
        min_price=graphene.Float(required=False),
        max_price=graphene.Float(required=False),
        min_discount=graphene.Int(required=False),
        in_stock_only=graphene.Boolean(required=False),
        sort=graphene.String(required=False),
        page=graphene.Int(required=False),
        per_page=graphene.Int(required=False),
    )

    def resolve_paginated_collection_products(
        root,
        info,
        slug,
        search=None,
        size=None,
        category=None,
        min_price=None,
        max_price=None,
        min_discount=None,
        in_stock_only=False,
        sort=None,
        page=1,
        per_page=12,
    ):
        if slug=="all":
            qs = Product.objects.select_related("category").all()
        else:
            col = Collection.objects.filter(slug=slug,is_active=True).first()
            if not col:
                return PaginatedProductsType(
                    items=[],total_count=0,page=1,total_pages=1,has_next=False,has_prev=False
                )
            qs=col.products.select_related("category").all()

        if search:
            qs = qs.filter(name__icontains=search)
        if size:
            qs = qs.filter(size__iexact=size)
        if category:
            qs = qs.filter(category__name__iexact=category)
        if min_price is not None:
            qs = qs.filter(price__gte=Decimal(str(min_price)))
        if max_price is not None:
            qs = qs.filter(price__lte=Decimal(str(max_price)))
        if min_discount is not None and min_discount > 0:
            safe_discount = min(int(min_discount), 95)
            multiplier = (Decimal("100") - Decimal(safe_discount)) / Decimal("100")
            qs = qs.filter(
                compare_at_price__isnull=False,
                compare_at_price__gt=0,
            ).filter(
                compare_at_price__gt=F("price"),
                price__lte=F("compare_at_price") * multiplier,
            )
        if in_stock_only:
            qs = qs.filter(stock__gt=0)

        if sort == "price_asc":
            qs = qs.order_by("price")
        elif sort == "price_desc":
            qs = qs.order_by("-price")
        else:
            qs = qs.order_by("-id")

        page = max(1, page or 1)
        per_page = max(1, min(per_page or 12, 48))
        total_count = qs.count()
        total_pages = max(1, math.ceil(total_count / per_page))
        start = (page - 1) * per_page
        items = qs[start : start + per_page]

        return PaginatedProductsType(
            items=items,
            total_count=total_count,
            page=page,
            total_pages=total_pages,
            has_next=page<total_pages,
            has_prev=page > 1,
        )

# ====================================================================
# MUTATIONS (Write operations: Create / Update / Delete / Login)
# ====================================================================
class Login(graphene.Mutation):
    # 1. Inputs expected from dashboard/
    class Arguments:
        username = graphene.String(required=True)
        password = graphene.String(required=True)

    # 2. Fields returned back to dashboard/
    token = graphene.String()
    username = graphene.String()

    # 3. Function that runs when `login(...)` is called
    def mutate(root, info, username, password):
        check_rate_limit(info, "admin_login", limit=10, window_seconds=60)
        user = authenticate(username=username, password=password)
        if not user or not user.is_staff:
            raise Exception("Invalid admin credentials")
        token = signer.sign(str(user.id))
        return Login(token=token, username=user.username)

class CreateCategory(graphene.Mutation):
    class Arguments:
        name = graphene.String(required=True)

    category = graphene.Field(CategoryType)

    def mutate(root, info, name):
        require_menu_access(info, "categories")
        category = Category.objects.create(name=name)
        return CreateCategory(category=category)


class CreateProduct(graphene.Mutation):
    class Arguments:
        name = graphene.String(required=True)
        description = graphene.String(required=False)
        price = graphene.Float(required=True)
        compare_at_price = graphene.Float(required=False)
        size = graphene.String(required=False)
        stock = graphene.Int(required=False)
        category_id=graphene.ID(required=False)
        image_url=graphene.String(required=False)
        gallery_images=graphene.List(graphene.String, required=False)

    product = graphene.Field(ProductType)

    def mutate(root, info, name, price, compare_at_price=None, description="", size="M", stock=10, category_id=None, image_url="", gallery_images=None):
        require_menu_access(info, "products")
        if price < 0:
            raise Exception("Price cannot be negative")
        if compare_at_price is not None and compare_at_price < 0:
            raise Exception("Compare-at price cannot be negative")
        if stock is not None and stock < 0:
            raise Exception("Stock cannot be negative")
        product = Product.objects.create(
            name=name,
            description=description,
            price=Decimal(str(price)),
            compare_at_price=Decimal(str(compare_at_price)) if compare_at_price is not None and compare_at_price > 0 else None,
            size=size,
            stock=stock,
            category_id=category_id or None,
            image_url=image_url,
            gallery_images=gallery_images or [],
        )
        return CreateProduct(product=product)


class DeleteProduct(graphene.Mutation):
    class Arguments:
        id = graphene.ID(required=True)

    ok = graphene.Boolean()

    def mutate(root, info, id):
        require_menu_access(info, "products")
        Product.objects.filter(pk=id).delete()
        return DeleteProduct(ok=True)
      

class UpdateProduct(graphene.Mutation):
    class Arguments:
        id=graphene.ID(required=True)
        name=graphene.String(required=False)
        description=graphene.String(required=False)
        size=graphene.String(required=False)
        category_id=graphene.ID(required=False)
        image_url=graphene.String(required=False)
        price=graphene.Float(required=False)
        compare_at_price=graphene.Float(required=False)
        stock=graphene.Int(required=False)
        gallery_images=graphene.List(graphene.String, required=False)

    product=graphene.Field(ProductType)

    def mutate(
        root,
        info,
        id,
        name=None,
        description=None,
        size=None,
        category_id=None,
        image_url=None,
        price=None,
        compare_at_price=None,
        stock=None,
        gallery_images=None,
    ):
        require_menu_access(info, "products")
        product=Product.objects.get(pk=id)

        if name is not None:
            product.name = name
        if description is not None:
            product.description = description
        if size is not None:
            product.size = size
        if category_id is not None:
            product.category_id = category_id or None
        if image_url is not None:
            product.image_url = image_url
        if price is not None:
            if price < 0:
                raise Exception("Price cannot be negative")
            product.price = Decimal(str(price))
        if compare_at_price is not None:
            if compare_at_price < 0:
                raise Exception("Compare-at price cannot be negative")
            product.compare_at_price = Decimal(str(compare_at_price)) if compare_at_price > 0 else None
        if stock is not None:
            if stock < 0:
                raise Exception("Stock cannot be negative")
            product.stock=stock
        if gallery_images is not None:
            product.gallery_images = gallery_images
        product.save()
        return UpdateProduct(product=product)


class CreateOrder(graphene.Mutation):
    class Arguments:
        product_id = graphene.ID(required=True)
        customer_name = graphene.String(required=False)
        phone=graphene.String(required=False)
        shipping_address=graphene.String(required=False)
        city=graphene.String(required=False)
        pincode= graphene.String(required=False)
        coupon_code = graphene.String(required=False)

    order = graphene.Field(OrderType)

    def mutate(root,
            info, 
            product_id, 
            customer_name="Guest",
            phone="",
            shipping_address="",
            city="",
            pincode="",
            coupon_code="",
        ):
        user = get_current_user(info)
        if not user:
            raise Exception("Please log in to place an order")
        with transaction.atomic():
            product = Product.objects.select_for_update().get(pk=product_id)
            if product.stock < 1:
                raise Exception("Out of stock")
            product.stock -= 1
            product.save()

            discount_amount = Decimal("0.00")
            applied_code = ""
            clean_code = (coupon_code or "").strip().upper()
            if clean_code:
                coupon = Coupon.objects.select_for_update().filter(code=clean_code).first()
                if not coupon:
                    raise Exception("Invalid coupon code")
                ok, msg = coupon.is_valid_for(product.price)
                if not ok:
                    raise Exception(msg)
                discount_amount = (
                    product.price * Decimal(coupon.discount_percent) / Decimal("100")
                ).quantize(Decimal("0.01"))
                coupon.used_count += 1
                coupon.save()
                applied_code = coupon.code

            final_price = max(Decimal("0.00"), product.price - discount_amount)
            order = Order.objects.create(
                product=product,
                user=user,
                customer_name=(customer_name or user.username)[:120],
                phone=(phone or "")[:20],
                shipping_address=(shipping_address or "")[:500],
                city=(city or "")[:80],
                pincode=(pincode or "")[:20],
                coupon_code=applied_code,
                discount_amount=discount_amount,
                final_price=final_price,
            )
        return CreateOrder(order=order)


class UpdateOrderStatus(graphene.Mutation):
    class Arguments:
        order_id = graphene.ID(required=True)
        status = graphene.String(required=True)
        tracking_number = graphene.String(required=False)
        courier_name = graphene.String(required=False)

    order = graphene.Field(OrderType)

    def mutate(root, info, order_id, status, tracking_number=None, courier_name=None):
        require_menu_access(info, "orders")
        if status not in ALLOWED_ORDER_STATUSES:
            raise Exception("Invalid order status")
        order = Order.objects.get(pk=order_id)
        order.status = status
        if tracking_number is not None:
            order.tracking_number = tracking_number.strip()[:80]
        if courier_name is not None:
            order.courier_name = courier_name.strip()[:60]
        order.save()
        return UpdateOrderStatus(order=order)

class CancelOrder(graphene.Mutation):
    class Arguments:
        order_id=graphene.ID(required=True)

    order=graphene.Field(OrderType)

    def mutate(root,info,order_id):
        user = get_current_user(info)
        if not user:
            raise Exception("Authentication required")

        with transaction.atomic():
            order=Order.objects.select_related("product").select_for_update().get(pk=order_id)
            is_order_admin = user.is_staff and (
                user.is_superuser or user.dashboard_menus.filter(key="orders").exists()
            )
            if order.user_id != user.id and not is_order_admin:
                raise Exception("Permission denied")
            if order.status =="Cancelled":
                raise Exception("Order is already cancelled")
            if order.status == "Delivered":
                raise Exception("Cannot cancel a delivered order")

            order.status="Cancelled"
            order.save()

            order.product.stock+=1
            order.product.save()

        return CancelOrder(order=order)


class AddReview(graphene.Mutation):
    class Arguments:
        product_id = graphene.ID(required=True)
        author_name = graphene.String(required=False)
        rating = graphene.Int(required=True)
        comment = graphene.String(required=False)

    review = graphene.Field(ReviewType)

    def mutate(root, info, product_id, rating, author_name="Guest", comment=""):
        user = get_current_user(info)
        if not user:
            raise Exception("Please log in to submit a review")
        check_rate_limit(info, "add_review", limit=10, window_seconds=60)
        product = Product.objects.get(pk=product_id)
        review = Review.objects.create(
            product=product,
            author_name=(author_name or user.username).strip()[:80],
            rating=max(1, min(5, rating)),
            comment=(comment or "").strip()[:1000],
        )
        return AddReview(review=review)

class ToggleMenuAccess(graphene.Mutation):
    class Arguments:
        menu_id=graphene.ID(required=True)
        user_id=graphene.ID(required=True)
     
    ok = graphene.Boolean()

    def mutate(root, info, menu_id, user_id):
        admin=get_admin_user(info)

        if not admin.is_superuser:
            raise Exception("Superuser required")
        menu=DashboardMenu.objects.get(pk=menu_id)
        target_user=User.objects.get(pk=user_id,is_staff=True)
        if menu.allowed_users.filter(pk=target_user.id).exists():
            menu.allowed_users.remove(target_user)
        else:
            menu.allowed_users.add(target_user)
        return ToggleMenuAccess(ok=True)

class SetShopMeta(graphene.Mutation):
    class Arguments:
        key=graphene.String(required=True)
        value=graphene.JSONString(required=True)
        is_private=graphene.Boolean(required=False)

    meta = graphene.Field(ShopMetaType)

    def mutate(root,info,key,value,is_private=False):
        require_menu_access(info,"shop-meta")
        meta,_=ShopMeta.objects.update_or_create(
            key=key.strip(),
            defaults={"value":value,"is_private":is_private},
        )
        return SetShopMeta(meta=meta)

class DeleteShopMeta(graphene.Mutation):
    class Arguments:
        key = graphene.String(required=True)

    ok = graphene.Boolean()

    def mutate(root, info, key):
        require_menu_access(info, "shop-meta")
        ShopMeta.objects.filter(key=key).delete()
        return DeleteShopMeta(ok=True)

class CreateVariant(graphene.Mutation):
    class Arguments:
        product_id = graphene.ID(required=True)       # Which Product? (e.g. Classic Hoodie's ID)
        sku = graphene.String(required=True)          # e.g. "HOODIE-BLK-M"
        price = graphene.Float(required=True)         # e.g. 45.00
        stock = graphene.Int(required=False)          # e.g. 10
        attributes = graphene.JSONString(required=True) # e.g. '{"Size": "M", "Color": "Black"}'

    variant = graphene.Field(ProductVariantType)

    def mutate(root, info, product_id, sku, price, attributes, stock=10):
        require_menu_access(info, "products")         # Only admins with "products" permission
        if price < 0:
            raise Exception("Price cannot be negative")
        if stock is not None and stock < 0:
            raise Exception("Stock cannot be negative")
        variant = ProductVariant.objects.create(
            product_id=product_id,
            sku=sku,
            price=Decimal(str(price)),                # Convert float -> Decimal for DecimalField
            stock=stock,
            attributes=attributes,
        )
        return CreateVariant(variant=variant)

class CustomerRegister(graphene.Mutation):
    class Arguments:
        username = graphene.String(required=True)
        password = graphene.String(required=True)
        email = graphene.String(required=False)

    token = graphene.String()
    username = graphene.String()

    def mutate(root, info, username, password, email=""):
        check_rate_limit(info, "customer_register", limit=5, window_seconds=60)
        clean_username = username.strip()
        if len(clean_username) < 3:
            raise Exception("Username must be at least 3 characters")
        validate_password(password)
        if User.objects.filter(username=clean_username).exists():
            raise Exception("Username already taken")
        user = User.objects.create_user(username=clean_username, password=password, email=(email or "").strip())
        token = signer.sign(str(user.id))
        return CustomerRegister(token=token, username=user.username)


class CustomerLogin(graphene.Mutation):
    class Arguments:
        username = graphene.String(required=True)
        password = graphene.String(required=True)

    token = graphene.String()
    username = graphene.String()

    def mutate(root, info, username, password):
        check_rate_limit(info, "customer_login", limit=10, window_seconds=60)
        user = authenticate(username=username, password=password)
        if not user:
            raise Exception("Invalid username or password")
        token = signer.sign(str(user.id))
        return CustomerLogin(token=token, username=user.username)

class ToggleWishlist(graphene.Mutation):
    class Arguments:
        product_id = graphene.ID(required=True)

    saved = graphene.Boolean()

    def mutate(root, info, product_id):
        user = get_current_user(info)
        if not user:
            raise Exception("Please log in to save items")
        existing = Wishlist.objects.filter(user=user, product_id=product_id)
        if existing.exists():
            existing.delete()
            return ToggleWishlist(saved=False)
        Wishlist.objects.create(user=user, product_id=product_id)
        return ToggleWishlist(saved=True)


class CreateCollection(graphene.Mutation):
    class Arguments:
        name = graphene.String(required=True)
        slug = graphene.String(required=False)
        description = graphene.String(required=False)
        image_url = graphene.String(required=False)
        is_active = graphene.Boolean(required=False)
        product_ids = graphene.List(graphene.ID, required=False)

    collection = graphene.Field(CollectionType)

    def mutate(
        root,
        info,
        name,
        slug=None,
        description="",
        image_url="",
        is_active=True,
        product_ids=None,
    ):
        get_admin_user(info)
        final_slug = slugify(slug or name)
        col = Collection.objects.create(
            name=name,
            slug=final_slug,
            description=description,
            image_url=image_url,
            is_active=is_active,
        )
        if product_ids is not None:
            col.products.set(product_ids)
        return CreateCollection(collection=col)


class UpdateCollection(graphene.Mutation):
    class Arguments:
        id = graphene.ID(required=True)
        name = graphene.String(required=False)
        slug = graphene.String(required=False)
        description = graphene.String(required=False)
        image_url = graphene.String(required=False)
        is_active = graphene.Boolean(required=False)
        product_ids = graphene.List(graphene.ID, required=False)

    collection = graphene.Field(CollectionType)

    def mutate(
        root,
        info,
        id,
        name=None,
        slug=None,
        description=None,
        image_url=None,
        is_active=None,
        product_ids=None,
    ):
        get_admin_user(info)
        col = Collection.objects.get(pk=id)
        if name is not None:
            col.name = name
        if slug is not None:
            col.slug = slugify(slug)
        if description is not None:
            col.description = description
        if image_url is not None:
            col.image_url = image_url
        if is_active is not None:
            col.is_active = is_active
        col.save()
        if product_ids is not None:
            col.products.set(product_ids)
        return UpdateCollection(collection=col)


class DeleteCollection(graphene.Mutation):
    class Arguments:
        id = graphene.ID(required=True)

    ok = graphene.Boolean()

    def mutate(root, info, id):
        get_admin_user(info)
        Collection.objects.filter(pk=id).delete()
        return DeleteCollection(ok=True)


class CreateCoupon(graphene.Mutation):
    class Arguments:
        code = graphene.String(required=True)
        discount_percent = graphene.Int(required=True)
        min_order_amount = graphene.Float(required=False)
        max_uses = graphene.Int(required=False)
        expires_at = graphene.String(required=False)

    coupon = graphene.Field(CouponType)

    def mutate(
        root,
        info,
        code,
        discount_percent,
        min_order_amount=0.0,
        max_uses=None,
        expires_at=None,
    ):
        require_menu_access(info, "coupons")
        clean_code = code.strip().upper()
        if not clean_code:
            raise Exception("Coupon code is required")
        if discount_percent < 1 or discount_percent > 90:
            raise Exception("Discount percent must be between 1 and 90")
        parsed_expiry = parse_datetime(expires_at) if expires_at else None
        coupon = Coupon.objects.create(
            code=clean_code,
            discount_percent=discount_percent,
            min_order_amount=Decimal(str(min_order_amount or 0)),
            max_uses=max_uses if max_uses and max_uses > 0 else None,
            expires_at=parsed_expiry,
        )
        return CreateCoupon(coupon=coupon)


class ToggleCoupon(graphene.Mutation):
    class Arguments:
        id = graphene.ID(required=True)

    coupon = graphene.Field(CouponType)

    def mutate(root, info, id):
        require_menu_access(info, "coupons")
        coupon = Coupon.objects.get(pk=id)
        coupon.active = not coupon.active
        coupon.save()
        return ToggleCoupon(coupon=coupon)


class DeleteCoupon(graphene.Mutation):
    class Arguments:
        id = graphene.ID(required=True)

    ok = graphene.Boolean()

    def mutate(root, info, id):
        require_menu_access(info, "coupons")
        Coupon.objects.filter(pk=id).delete()
        return DeleteCoupon(ok=True)


class UpdateMyProfile(graphene.Mutation):
    class Arguments:
        full_name = graphene.String(required=False)
        phone = graphene.String(required=False)
        shipping_address = graphene.String(required=False)
        city = graphene.String(required=False)
        pincode = graphene.String(required=False)

    profile = graphene.Field(CustomerProfileType)

    def mutate(
        root,
        info,
        full_name=None,
        phone=None,
        shipping_address=None,
        city=None,
        pincode=None,
    ):
        user = get_current_user(info)
        if not user:
            raise Exception("Please log in to update your profile")
        profile, _ = CustomerProfile.objects.get_or_create(
            user=user,
            defaults={"full_name": user.username},
        )
        if full_name is not None:
            profile.full_name = full_name.strip()[:120]
        if phone is not None:
            profile.phone = phone.strip()[:20]
        if shipping_address is not None:
            profile.shipping_address = shipping_address.strip()[:500]
        if city is not None:
            profile.city = city.strip()[:80]
        if pincode is not None:
            profile.pincode = pincode.strip()[:20]
        profile.save()
        return UpdateMyProfile(profile=profile)

class CartMergeInput(graphene.InputObjectType):
    product_id = graphene.ID(required=True)
    variant_label = graphene.String(required=False)
    quantity = graphene.Int(required=True)

class AddToCart(graphene.Mutation):
    class Arguments:
        product_id = graphene.ID(required=True)
        variant_label = graphene.String(required=False)
        quantity = graphene.Int(required=False)

    cart = graphene.Field(CartType)

    def mutate(root,info,product_id,variant_label="",quantity=1):
        user = get_current_user(info)
        if not user:
            raise Exception("Authentication required")
        qty = max(1,int(quantity or 1))
        label = (variant_label or "")[:120]

        with transaction.atomic():
            product = Product.objects.get(pk=product_id)
            if product.stock<1:
                raise Exception("out of stock")
            cart,_=Cart.objects.get_or_create(user=user)
            item,created = CartItem.objects.select_for_update().get_or_create(
                cart=cart,
                product=product,
                variant_label=label,
                defaults={"quantity":min(qty,product.stock)},
            )
            if not created:
                item.quantity = min(item.quantity + qty,product.stock)
                item.save()
        return AddToCart(cart=cart)

class UpdateCartItem(graphene.Mutation):
    class Arguments:
        product_id = graphene.ID(required=True)
        variant_label = graphene.String(required=False)
        quantity = graphene.Int(required=True)

    cart = graphene.Field(CartType)

    def mutate(root,info,product_id,quantity,variant_label=""):
        user = get_current_user(info)
        if not user:
            raise Exception("Authentication required")
        cart , _ = Cart.objects.get_or_create(user=user)
        label = (variant_label or "")[:120]

        if quantity <= 0:
            CartItem.objects.filter(cart=cart,product_id=product_id,variant_label=label).delete()
        else:
            product = Product.objects.get(pk=product_id)
            item, created = CartItem.objects.get_or_create(
                cart=cart,
                product=product,
                variant_label=label,
                defaults={"quantity": min(quantity, product.stock)},
            )
            if not created:
                item.quantity = min(quantity,product.stock)
                item.save()
        return UpdateCartItem(cart=cart)

class MergeCart(graphene.Mutation):
    class Arguments:
        items=graphene.List(CartMergeInput,required=True)
    
    cart=graphene.Field(CartType)

    def mutate(root,info,items):
        user = get_current_user(info)
        if not user:
            raise Exception("Authentication required")
        cart,_=Cart.objects.get_or_create(user=user)

        with transaction.atomic():
            for entry in items:
                product=Product.objects.filter(pk=entry.product_id).first()

                if not product or product.stock<1:
                    continue
                label = (entry.variant_label or "")[:120]
                qty = max(1, int(entry.quantity))

                item,created = CartItem.objects.select_for_update().get_or_create(
                    cart=cart,
                    product=product,
                    variant_label=label,
                    defaults = {"quantity":min(qty,product.stock)}
                )

                if not created:
                    item.quantity = min(max(item.quantity,qty),product.stock)
                    item.save()
        return MergeCart(cart=cart)


class CheckoutCart(graphene.Mutation):
    class Arguments:
        customer_name = graphene.String(required=False)
        phone = graphene.String(required=False)
        shipping_address = graphene.String(required=False)
        city = graphene.String(required=False)
        pincode = graphene.String(required=False)
        coupon_code = graphene.String(required=False)

    orders = graphene.List(OrderType)

    def mutate(
        root,
        info,
        customer_name="Guest",
        phone="",
        shipping_address="",
        city="",
        pincode="",
        coupon_code="",
    ):
        user = get_current_user(info)
        if not user:
            raise Exception("Please log in to place an order")

        with transaction.atomic():
            cart = Cart.objects.select_for_update().filter(user=user).first()

            if not cart or not cart.items.exists():
                raise Exception("Your cart is empty")
            
            cart_items = list(cart.items.select_related("product").order_by("id"))
            subtotal = sum(ci.product.price*ci.quantity for ci in cart_items)

            coupon = None
            discount_pct=Decimal("0")
            clean_code = (coupon_code or "").strip().upper()
            if clean_code:
                coupon = Coupon.objects.select_for_update().filter(code=clean_code).first()

                if not coupon:
                    raise Exception("Invalid coupon code")
                ok,msg = coupon.is_valid_for(subtotal)

                if not ok:
                    raise Exception(msg)
                
                discount_pct  = Decimal(coupon.discount_percent)
                coupon.used_count+=1
                coupon.save()

            created_orders=[]
            for ci in cart_items:
                product=Product.objects.select_for_update().get(pk=ci.product_id)

                if product.stock < ci.quantity:
                    raise Exception(f"Only {product.stock} left for {product.name}")
                product.stock -= ci.quantity
                product.save()

                item_discount = (
                    product.price * discount_pct / Decimal("100")
                ).quantize(Decimal("0.01"))
                item_final = max(Decimal("0.00"),product.price-item_discount)

                for _ in range(ci.quantity):
                    created_orders.append(
                        Order.objects.create(
                            product=product,
                            user=user,
                            customer_name=(customer_name or user.username)[:120],
                            phone=(phone or "")[:20],
                            shipping_address=(shipping_address or "")[:500],
                            city=(city or "")[:80],
                            pincode=(pincode or "")[:20],
                            coupon_code=coupon.code if coupon else "",
                            discount_amount=item_discount,
                            final_price=item_final,
                        )
                    )

            cart.items.all().delete()
        return CheckoutCart(orders=created_orders)


def _normalize_sections(raw_sections):
    if raw_sections is None:
        return []
    if not isinstance(raw_sections, list):
        raise Exception("Sections must be a list of {heading, body} items")
    cleaned = []
    for sec in raw_sections:
        if not isinstance(sec, dict):
            continue
        heading = str(sec.get("heading", "")).strip()[:200]
        body = str(sec.get("body", "")).strip()
        image_url = str(sec.get("imageUrl") or sec.get("image_url") or "").strip()[:500]
        if heading or body or image_url:
            cleaned.append({"heading": heading, "body": body, "imageUrl": image_url})
    return cleaned


class CreateStaticPage(graphene.Mutation):
    class Arguments:
        title = graphene.String(required=True)
        slug = graphene.String(required=False)
        image_url = graphene.String(required=False)
        sections = graphene.JSONString(required=False)
        show_in_footer = graphene.Boolean(required=False)
        is_published = graphene.Boolean(required=False)

    page = graphene.Field(StaticPageType)

    def mutate(
        root,
        info,
        title,
        slug="",
        image_url="",
        sections=None,
        show_in_footer=True,
        is_published=True,
    ):
        require_menu_access(info, "pages")
        clean_title = title.strip()
        if not clean_title:
            raise Exception("Title is required")
        clean_slug = slugify(slug or clean_title)
        if not clean_slug:
            raise Exception("Valid slug is required")
        if StaticPage.objects.filter(slug=clean_slug).exists():
            raise Exception(f"Page with slug '{clean_slug}' already exists")

        page = StaticPage.objects.create(
            title=clean_title[:160],
            slug=clean_slug[:160],
            image_url=(image_url or "").strip()[:500],
            sections=_normalize_sections(sections),
            show_in_footer=show_in_footer,
            is_published=is_published,
        )
        return CreateStaticPage(page=page)


class UpdateStaticPage(graphene.Mutation):
    class Arguments:
        id = graphene.ID(required=True)
        title = graphene.String(required=False)
        slug = graphene.String(required=False)
        image_url = graphene.String(required=False)
        sections = graphene.JSONString(required=False)
        show_in_footer = graphene.Boolean(required=False)
        is_published = graphene.Boolean(required=False)

    page = graphene.Field(StaticPageType)

    def mutate(
        root,
        info,
        id,
        title=None,
        slug=None,
        image_url=None,
        sections=None,
        show_in_footer=None,
        is_published=None,
    ):
        require_menu_access(info, "pages")
        page = StaticPage.objects.get(pk=id)

        if title is not None:
            clean_title = title.strip()
            if not clean_title:
                raise Exception("Title cannot be empty")
            page.title = clean_title[:160]
        if slug is not None:
            clean_slug = slugify(slug)
            if not clean_slug:
                raise Exception("Valid slug is required")
            if StaticPage.objects.filter(slug=clean_slug).exclude(pk=id).exists():
                raise Exception(f"Page with slug '{clean_slug}' already exists")
            page.slug = clean_slug[:160]
        if image_url is not None:
            page.image_url = image_url.strip()[:500]
        if sections is not None:
            page.sections = _normalize_sections(sections)
        if show_in_footer is not None:
            page.show_in_footer = show_in_footer
        if is_published is not None:
            page.is_published = is_published

        page.save()
        return UpdateStaticPage(page=page)


class DeleteStaticPage(graphene.Mutation):
    class Arguments:
        id = graphene.ID(required=True)

    ok = graphene.Boolean()

    def mutate(root, info, id):
        require_menu_access(info, "pages")
        StaticPage.objects.filter(pk=id).delete()
        return DeleteStaticPage(ok=True)



# Registers all mutations (Python snake_case becomes GraphQL camelCase automatically)
class Mutation(graphene.ObjectType):
    login = Login.Field()
    create_category = CreateCategory.Field()
    create_product = CreateProduct.Field()
    delete_product = DeleteProduct.Field()
    create_order = CreateOrder.Field()
    update_order_status = UpdateOrderStatus.Field()
    update_product = UpdateProduct.Field()
    cancel_order = CancelOrder.Field()
    add_review = AddReview.Field()
    toggle_menu_access=ToggleMenuAccess.Field()
    set_shop_meta = SetShopMeta.Field()
    delete_shop_meta = DeleteShopMeta.Field()
    create_variant = CreateVariant.Field()
    customer_register = CustomerRegister.Field()
    customer_login = CustomerLogin.Field()
    toggle_wishlist = ToggleWishlist.Field()
    create_collection = CreateCollection.Field()
    update_collection = UpdateCollection.Field()
    delete_collection = DeleteCollection.Field()
    create_coupon = CreateCoupon.Field()
    toggle_coupon = ToggleCoupon.Field()
    delete_coupon = DeleteCoupon.Field()
    update_my_profile = UpdateMyProfile.Field()
    add_to_cart = AddToCart.Field()
    update_cart_item = UpdateCartItem.Field()
    merge_cart = MergeCart.Field()
    checkout_cart = CheckoutCart.Field()
    create_static_page = CreateStaticPage.Field()
    update_static_page = UpdateStaticPage.Field()
    delete_static_page = DeleteStaticPage.Field()


# Entry point referenced by settings.py (`GRAPHENE = {"SCHEMA": "store.schema.schema"}`)
schema = graphene.Schema(query=Query, mutation=Mutation)
