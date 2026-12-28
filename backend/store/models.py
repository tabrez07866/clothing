from django.db import models
from django.conf import settings
from django.utils import timezone

class Category(models.Model):
    name = models.CharField(max_length=80, unique=True)

    def __str__(self):
        return self.name


class Product(models.Model):
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True, default="")
    price = models.DecimalField(max_digits=8, decimal_places=2)
    compare_at_price = models.DecimalField(
        max_digits=8, decimal_places=2, null=True, blank=True
    )
    size = models.CharField(max_length=10, default="M")
    stock = models.PositiveIntegerField(default=10)
    image_url=models.URLField(blank=True,default="")
    gallery_images=models.JSONField(default=list,blank=True)
    category = models.ForeignKey(
        Category,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="products",
    )
     # Link Product -> ProductType (e.g. Classic Hoodie -> Apparel)
    product_type = models.ForeignKey(
        "ProductType", on_delete=models.SET_NULL, null=True, blank=True, related_name="products"
    )

    def __str__(self):
        return self.name


class Order(models.Model):
    product=models.ForeignKey(Product,on_delete=models.CASCADE)
    user=models.ForeignKey(
        settings.AUTH_USER_MODEL,on_delete=models.SET_NULL,null=True,blank=True,related_name="orders"
    )
    customer_name=models.CharField(max_length=120,default="Guest")
    phone=models.CharField(max_length=20,blank=True,default="")
    shipping_address= models.TextField(blank=True,default="")
    city=models.CharField(max_length=80,blank=True,default="")
    pincode=models.CharField(max_length=20,blank=True,default="")
    coupon_code = models.CharField(max_length=30, blank=True, default="")
    discount_amount = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    final_price = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    tracking_number = models.CharField(max_length=80, blank=True, default="")
    courier_name = models.CharField(max_length=60, blank=True, default="")
    status = models.CharField(max_length=20,default="Pending")
    created_at=models.DateTimeField(auto_now_add=True)

class Review(models.Model):
    product = models.ForeignKey(
        Product, on_delete=models.CASCADE, related_name="reviews"
    )
    author_name = models.CharField(max_length=80, default="Guest")
    rating = models.PositiveIntegerField(default=5)
    comment = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)


class DashboardMenu(models.Model):
    key=models.CharField(max_length=50,unique=True)
    label=models.CharField(max_length=80)
    route=models.CharField(max_length=120,blank=True,default="")
    icon=models.CharField(max_length=40,blank=True,default="grid")
    parent=models.ForeignKey(
        "self",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="children",
    )
    order=models.PositiveIntegerField(default=0)
    allowed_users=models.ManyToManyField(
        settings.AUTH_USER_MODEL,blank=True,related_name="dashboard_menus"
    )

    def __str__(self):
        return f"{self.parent.label} -> {self.label}" if self.parent else self.label


class ShopMeta(models.Model):
    key=models.CharField(max_length=100,unique=True)
    value=models.JSONField(default=dict,blank=True)
    is_private=models.BooleanField(default=False)
    updated_at=models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.key} ({'private' if self.is_private else 'public'})"

# 1. ATTRIBUTE = What properties exist? 
# (e.g. "Size", "Color", "Fabric")
class Attribute(models.Model):
    name=models.CharField(max_length=80,unique=True)

    def __str__(self):
        return self.name



# 2. PRODUCT TYPE = Template for a kind of product 
# (e.g. "Apparel" needs Size + Color; "Shoes" needs UK Size)

class ProductType(models.Model):
    name = models.CharField(max_length=80,unique=True)
    # ManyToMany because "Size" can belong to BOTH "Apparel" and "Shoes"
    attributes = models.ManyToManyField(Attribute, blank=True, related_name="product_types")

    def __str__(self):
        return self.name


# 4. PRODUCT VARIANT = Each buyable version of that Product 
# (its own SKU, price, stock, and options)
class ProductVariant(models.Model):
        # ForeignKey -> Product: if Classic Hoodie is deleted, delete all its variants too (CASCADE)
        # related_name="variants" lets us do `hoodie.variants.all()` in Python & GraphQL!
        product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="variants")
        sku = models.CharField(max_length=60, unique=True)
        price = models.DecimalField(max_digits=8, decimal_places=2)
        stock = models.PositiveIntegerField(default=10)
        attributes = models.JSONField(default=dict, blank=True)

        def __str__(self):
            return f"{self.product.name} ({self.sku})"


class Wishlist(models.Model):
    user=models.ForeignKey(
        settings.AUTH_USER_MODEL,on_delete=models.CASCADE
    )
    product= models.ForeignKey(Product,on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("user","product" ) #prevents duplicate saves for the same product

    def __str__(self):
        return f"{self.user.username} ❤️ {self.product.name}"

class Cart(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,related_name="cart"
    )
    updated_at=models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Cart({self.user.username})"

class CartItem(models.Model):
    cart = models.ForeignKey(Cart,on_delete=models.CASCADE,related_name="items")
    product = models.ForeignKey(Product,on_delete=models.CASCADE)
    variant_label = models.CharField(max_length=120,blank=True,default="")
    quantity = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("cart","product","variant_label")
    
    def __str__(self):
        return f"{self.product.name} x {self.quantity}"

class Collection(models.Model):
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140,unique=True)
    description = models.TextField(blank=True,default="")
    image_url = models.URLField(blank=True,default="")
    is_active = models.BooleanField(default=True)
    products = models.ManyToManyField(
        Product,blank=True,related_name="collections"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name




class Coupon(models.Model):
    code = models.CharField(max_length=30, unique=True)
    discount_percent = models.PositiveIntegerField()
    min_order_amount = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    max_uses = models.PositiveIntegerField(null=True, blank=True)
    used_count = models.PositiveIntegerField(default=0)
    active = models.BooleanField(default=True)
    expires_at = models.DateTimeField(null=True, blank=True)

    def save(self, *args, **kwargs):
        self.code = self.code.strip().upper()
        super().save(*args, **kwargs)

    def is_valid_for(self, subtotal):
        if not self.active:
            return False, "Coupon is inactive"
        if self.expires_at and timezone.now() > self.expires_at:
            return False, "Coupon has expired"
        if self.max_uses is not None and self.used_count >= self.max_uses:
            return False, "Coupon usage limit reached"
        if subtotal < self.min_order_amount:
            return False, f"Minimum order amount is ${self.min_order_amount}"
        return True, ""

    def __str__(self):
        return f"{self.code} ({self.discount_percent}% OFF)"


class CustomerProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile"
    )
    full_name = models.CharField(max_length=120, blank=True, default="")
    phone = models.CharField(max_length=20, blank=True, default="")
    shipping_address = models.TextField(blank=True, default="")
    city = models.CharField(max_length=80, blank=True, default="")
    pincode = models.CharField(max_length=20, blank=True, default="")
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Profile({self.user.username})"


class StaticPage(models.Model):
    title = models.CharField(max_length=160)
    slug = models.SlugField(max_length=160, unique=True)
    image_url = models.URLField(blank=True, default="")
    sections = models.JSONField(default=list, blank=True)
    show_in_footer = models.BooleanField(default=True)
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.title} (/{self.slug})"
