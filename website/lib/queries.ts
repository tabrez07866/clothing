// Centralized GraphQL Queries for the Customer Storefront

export const GET_MY_CART = `
  query GetMyCart {
    myCart {
      items {
        variantLabel
        quantity
        product {
          id
          name
          price
          stock
          imageUrl
        }
      }
    }
  }
`;

export const GET_MY_WISHLIST_IDS = `
  query GetMyWishlistIds {
    myWishlist {
      product {
        id
      }
    }
  }
`;

export const GET_MY_PROFILE = `
  query GetMyProfile {
    myProfile {
      fullName
      phone
      shippingAddress
      city
      pincode
    }
  }
`;

export const GET_MY_ORDERS = `
  query GetMyOrders {
    myOrders {
      id
      status
      createdAt
      trackingNumber
      courierName
      couponCode
      discountAmount
      finalPrice
      shippingAddress
      city
      pincode
      product {
        id
        name
        price
        imageUrl
      }
    }
  }
`;

export const VALIDATE_COUPON = `
  query ValidateCoupon($code: String!, $subtotal: Float!) {
    validateCoupon(code: $code, subtotal: $subtotal) {
      valid
      message
      code
      discountPercent
      discountAmount
      finalTotal
    }
  }
`;

export const GET_PAGINATED_COLLECTION_PRODUCTS = `
  query GetPaginatedCollectionProducts(
    $slug: String!
    $search: String
    $size: String
    $category: String
    $sort: String
    $minPrice: Float
    $maxPrice: Float
    $inStockOnly: Boolean
    $page: Int
    $perPage: Int
  ) {
    paginatedCollectionProducts(
      slug: $slug
      search: $search
      size: $size
      category: $category
      sort: $sort
      minPrice: $minPrice
      maxPrice: $maxPrice
      inStockOnly: $inStockOnly
      page: $page
      perPage: $perPage
    ) {
      totalCount
      page
      totalPages
      hasNext
      hasPrev
      items {
        id
        name
        price
        compareAtPrice
        size
        stock
        imageUrl
        category {
          name
        }
      }
    }
  }
`;
