from django.contrib import admin

# Register your models here.

from .models import (
    Category,
    Product,
    Order,
    Review,
    DashboardMenu,
    ShopMeta,
    Attribute,
    ProductType,
    ProductVariant,
    Wishlist,
    Collection
)

admin.site.register(Category)
admin.site.register(Product)
admin.site.register(Order)
admin.site.register(Review)
admin.site.register(DashboardMenu)
admin.site.register(ShopMeta)
admin.site.register(Attribute)
admin.site.register(ProductType)
admin.site.register(ProductVariant)
admin.site.register(Wishlist)
admin.site.register(Collection)