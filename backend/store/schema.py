"""
====================================================================
HOW GRAPHQL EXECUTES REQUESTS IN THIS FILE
====================================================================
When Next.js sends a POST request to http://localhost:8000/graphql/:
  urls.py -> sends the request to `schema` (at the bottom of this file).

1) IF THE REQUEST IS A "query" (reading data, e.g. `{ products { id name } }`):
   - Step 1: `schema` looks inside `class Query`.
   - Step 2: `Query` finds the field `products` and automatically calls
             `resolve_products(root, info)`.
             (Rule: for any field named `xyz`, Graphene calls `resolve_xyz`.)
   - Step 3: `resolve_products` fetches rows from SQLite (`Product.objects.all()`).
   - Step 4: `ProductType` converts each row into JSON (only the fields requested).

2) IF THE REQUEST IS A "mutation" (changing data, e.g. `mutation { createOrder(...) }`):
   - Step 1: `schema` looks inside `class Mutation`.
   - Step 2: `Mutation` maps `createOrder` (camelCase in JS) -> `create_order` -> `CreateOrder`.
   - Step 3: Graphene checks `CreateOrder.Arguments` (validates inputs).
   - Step 4: Graphene calls `CreateOrder.mutate(root, info, ...)`, saves to SQLite,
             and returns the result as JSON.
====================================================================
"""

import graphene
from graphene_django import DjangoObjectType
from django.contrib.auth import authenticate, get_user_model
from django.core.signing import TimestampSigner, BadSignature, SignatureExpired
from django.db.models import Sum
from .models import Category,Product, Order,Review

signer = TimestampSigner()
User = get_user_model()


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


# ====================================================================
# TYPES (Step 4 of a Query: shapes database rows into GraphQL JSON)
# ====================================================================
class ProductType(DjangoObjectType):
    class Meta:
        model = Product
        fields = ("id", "name", "price", "size", "stock","image_url","category", "reviews")


class OrderType(DjangoObjectType):
    class Meta:
        model = Order
        fields = ("id", "product", "customer_name", "status", "created_at")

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



# ====================================================================
# QUERIES (Read-only: called when Next.js sends `{ products ... }`)
# ====================================================================
class Query(graphene.ObjectType):
    # Allow `products` to optionally receive `search` and `size` from the 
    categories=graphene.List(CategoryType)
    stats = graphene.Field(StatsType)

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
        get_admin_user(info)  # gatekeeper: stops here if not a logged-in admin
        return Order.objects.select_related("product").all()
    
    my_orders=graphene.List(OrderType,customer_name=graphene.String(required=True))

    def resolve_my_orders(root,info,customer_name):
        return(
            Order.objects.select_related("product")
            .filter(customer_name__iexact=customer_name)
            .order_by("-created_at")
        )
    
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
        get_admin_user(info)
        category = Category.objects.create(name=name)
        return CreateCategory(category=category)


class CreateProduct(graphene.Mutation):
    class Arguments:
        name = graphene.String(required=True)
        price = graphene.Float(required=True)
        size = graphene.String(required=False)
        stock = graphene.Int(required=False)
        category_id=graphene.ID(required=False)
        image_url=graphene.String(required=False)

    product = graphene.Field(ProductType)

    def mutate(root, info, name, price, size="M", stock=10, category_id=None,image_url=""):
        get_admin_user(info)  # admin only
        product = Product.objects.create(name=name, price=price, size=size, stock=stock,category_id=category_id or None,image_url=image_url,)
        return CreateProduct(product=product)


class DeleteProduct(graphene.Mutation):
    class Arguments:
        id = graphene.ID(required=True)

    ok = graphene.Boolean()

    def mutate(root, info, id):
        get_admin_user(info)  # admin only
        Product.objects.filter(pk=id).delete()
        return DeleteProduct(ok=True)
      

class UpdateProduct(graphene.Mutation):
    class Arguments:
        id=graphene.ID(required=True)
        price=graphene.Float(required=False)
        stock=graphene.Int(required=False)

    product=graphene.Field(ProductType)

    def mutate(root, info, id, price=None, stock=None):
        get_admin_user(info) # admin only 
        product=Product.objects.get(pk=id)

        if price is not None:
            product.price=price
        if stock is not None:
            product.stock=stock
        product.save()
        return UpdateProduct(product=product)


class CreateOrder(graphene.Mutation):
    class Arguments:
        product_id = graphene.ID(required=True)
        customer_name = graphene.String(required=False)

    order = graphene.Field(OrderType)

    def mutate(root, info, product_id, customer_name="Guest"):
        # Public: customers on website/ can place orders without logging in
        product = Product.objects.get(pk=product_id)
        if product.stock < 1:
            raise Exception("Out of stock")
        product.stock -= 1
        product.save()
        order = Order.objects.create(product=product, customer_name=customer_name)
        return CreateOrder(order=order)


class UpdateOrderStatus(graphene.Mutation):
    class Arguments:
        order_id = graphene.ID(required=True)
        status = graphene.String(required=True)

    order = graphene.Field(OrderType)

    def mutate(root, info, order_id, status):
        get_admin_user(info)  # admin only
        order = Order.objects.get(pk=order_id)
        order.status = status
        order.save()
        return UpdateOrderStatus(order=order)

class CancelOrder(graphene.Mutation):
    class Arguments:
        order_id=graphene.ID(required=True)

    order=graphene.Field(OrderType)

    def mutate(root,info,order_id):
        order=Order.objects.select_related("product").get(pk=order_id)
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
        product = Product.objects.get(pk=product_id)
        review = Review.objects.create(
            product=product,
            author_name=author_name,
            rating=max(1, min(5, rating)),
            comment=comment,
        )
        return AddReview(review=review)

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


# Entry point referenced by settings.py (`GRAPHENE = {"SCHEMA": "store.schema.schema"}`)
schema = graphene.Schema(query=Query, mutation=Mutation)
