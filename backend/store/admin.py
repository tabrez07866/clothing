from django.contrib import admin

# Register your models here.

from .models import Category, Product, Order, Review, DashboardMenu,ShopMeta

admin.site.register(Category)
admin.site.register(Product)
admin.site.register(Order)
admin.site.register(Review)
admin.site.register(DashboardMenu)
admin.site.register(ShopMeta)
