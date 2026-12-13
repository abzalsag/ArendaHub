// Mirrors the JSON produced by backend/internal/handler/http. Keep the two in sync.

export interface ApiErrorBody {
  error: {
    code: string
    message: string
    fields?: Record<string, string>
  }
}

export interface ApiUser {
  id: string
  email: string
  full_name: string
  phone: string
  created_at: string
}

export type ApiPublicUser = Pick<ApiUser, 'id' | 'full_name' | 'created_at'>

export interface AuthResponse {
  token: string
  user: ApiUser
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest extends LoginRequest {
  full_name: string
  phone: string
}

export type UpdateProfileRequest = Partial<Pick<ApiUser, 'full_name' | 'phone'>>

export interface ApiCategory {
  id: number
  slug: string
  name: string
}

export interface ApiListing {
  id: string
  owner: { id: string; full_name: string }
  category: ApiCategory
  title: string
  description: string
  price_per_day: number
  deposit: number
  city: string
  status: 'active' | 'archived'
  created_at: string
  updated_at: string
}

export interface ListingInput {
  category_id: number
  title: string
  description: string
  price_per_day: number
  deposit: number
  city: string
}

export interface ListingSearch {
  q?: string
  /** Category id. */
  category?: number
  city?: string
  min_price?: number
  max_price?: number
  limit?: number
  offset?: number
}

export interface ListingPage {
  items: ApiListing[]
  total: number
  limit: number
  offset: number
}

export interface ItemsResponse<T> {
  items: T[]
}
