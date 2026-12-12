from django.db import models

# Create your models here.

from django.db import models

class Category(models.Model):
    name = models.CharField(max_length=80, unique=True)

    def __str__(self):
        return self.name

class Product(models.Model):
    name = models.CharField(max_length=120)
    price = models.DecimalField(max_digits=8, decimal_places=2)
    size = models.CharField(max_length=10, default="M")
    stock = models.PositiveIntegerField(default=10)
    image_url=models.URLField(blank=True,default="")
    category = models.ForeignKey(
        Category,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="products",
    )

    def __str__(self):
        return self.name

class Order(models.Model):
    product=models.ForeignKey(Product,on_delete=models.CASCADE)
    customer_name=models.CharField(max_length=120,default="Guest")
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

