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
    $minDiscount: Int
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
      minDiscount: $minDiscount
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

export const GET_PRODUCTS = `
  query GetProducts {
    products {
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
`;

export const GET_HOME_TOP_DATA = `
  query GetHomeTopData {
    collections {
      id
      name
      slug
      imageUrl
      products {
        id
      }
    }
    shopMeta(keys: ["banner_slider"]) {
      key
      value
    }
  }
`;

export const GET_COLLECTIONS_OVERVIEW = `
  query GetCollectionsOverview {
    collections {
      id
      name
      slug
      description
      imageUrl
      products {
        id
      }
    }
  }
`;

export const GET_PRODUCTS_COVERS = `
  query GetProductsCovers {
    products {
      id
      imageUrl
    }
  }
`;

export const GET_COLLECTION_META = `
  query GetCollectionMeta($slug: String!) {
    collection(slug: $slug) {
      id
      name
      description
      imageUrl
    }
  }
`;

export const GET_CATEGORIES = `
  query GetCategories {
    categories {
      name
    }
  }
`;

export const GET_COLLECTION_WITH_PRODUCTS = `
  query GetCollectionWithProducts($slug: String!) {
    collection(slug: $slug) {
      id
      name
      slug
      description
      products {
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

export const GET_PRODUCT_DETAIL = `
  query GetProductDetail($id: ID!) {
    product(id: $id) {
      id
      name
      description
      price
      compareAtPrice
      size
      stock
      imageUrl
      galleryImages
      category {
        name
      }
      reviews {
        id
        authorName
        rating
        comment
      }
      variants {
        id
        sku
        price
        stock
        attributes
      }
    }
  }
`;

export const GET_MY_WISHLIST_ITEMS = `
  query GetMyWishlistItems {
    myWishlist {
      id
      product {
        id
        name
        price
        size
        stock
        imageUrl
      }
    }
  }
`;


export const GET_SEARCH_SUGGESTIONS = `
  query GetSearchSuggestions($search: String!, $perPage: Int) {
    paginatedCollectionProducts(slug: "all", search: $search, perPage: $perPage) {
      items {
        id
        name
        price
        imageUrl
      }
    }
  }
`;

export const GET_STATIC_PAGES = `
  query GetStaticPages {
    staticPages {
      id
      title
      slug
      showInFooter
    }
  }
`;

export const GET_STATIC_PAGE = `
  query GetStaticPage($slug: String!) {
    staticPage(slug: $slug) {
      id
      title
      slug
      imageUrl
      sections
      updatedAt
    }
  }
`;
