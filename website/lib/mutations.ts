// Centralized GraphQL Mutations for the Customer Storefront

export const ADD_TO_CART = `
  mutation AddToCart($productId: ID!, $variantLabel: String, $quantity: Int) {
    addToCart(productId: $productId, variantLabel: $variantLabel, quantity: $quantity) {
      cart {
        id
      }
    }
  }
`;

export const UPDATE_CART_ITEM = `
  mutation UpdateCartItem($productId: ID!, $variantLabel: String, $quantity: Int!) {
    updateCartItem(productId: $productId, variantLabel: $variantLabel, quantity: $quantity) {
      cart {
        id
      }
    }
  }
`;

export const MERGE_CART = `
  mutation MergeCart($items: [CartMergeInput]!) {
    mergeCart(items: $items) {
      cart {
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
  }
`;

export const CHECKOUT_CART = `
  mutation CheckoutCart(
    $customerName: String
    $phone: String
    $shippingAddress: String
    $city: String
    $pincode: String
    $couponCode: String
  ) {
    checkoutCart(
      customerName: $customerName
      phone: $phone
      shippingAddress: $shippingAddress
      city: $city
      pincode: $pincode
      couponCode: $couponCode
    ) {
      orders {
        id
      }
    }
  }
`;

export const UPDATE_MY_PROFILE = `
  mutation UpdateMyProfile(
    $fullName: String
    $phone: String
    $shippingAddress: String
    $city: String
    $pincode: String
  ) {
    updateMyProfile(
      fullName: $fullName
      phone: $phone
      shippingAddress: $shippingAddress
      city: $city
      pincode: $pincode
    ) {
      profile {
        fullName
        phone
        shippingAddress
        city
        pincode
      }
    }
  }
`;

export const CANCEL_ORDER = `
  mutation CancelOrder($orderId: ID!) {
    cancelOrder(orderId: $orderId) {
      order {
        id
        status
      }
    }
  }
`;

export const TOGGLE_WISHLIST = `
  mutation ToggleWishlist($productId: ID!) {
    toggleWishlist(productId: $productId) {
      saved
    }
  }
`;

export const CUSTOMER_REGISTER = `
  mutation CustomerRegister($username: String!, $password: String!, $email: String) {
    customerRegister(username: $username, password: $password, email: $email) {
      token
      username
    }
  }
`;

export const CUSTOMER_LOGIN = `
  mutation CustomerLogin($username: String!, $password: String!) {
    customerLogin(username: $username, password: $password) {
      token
      username
    }
  }
`;

export const ADD_REVIEW = `
  mutation AddReview($productId: ID!, $authorName: String, $rating: Int!, $comment: String) {
    addReview(productId: $productId, authorName: $authorName, rating: $rating, comment: $comment) {
      review {
        id
      }
    }
  }
`;
