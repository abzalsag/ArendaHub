import { request } from './client'
import type {
  ApiCategory,
  ApiListing,
  ItemsResponse,
  ListingInput,
  ListingPage,
  ListingSearch,
} from './types'

const listingPath = (id: string) => `/listings/${encodeURIComponent(id)}`

export const getCategories = () =>
  request<ItemsResponse<ApiCategory>>('/categories')

export function searchListings(search: ListingSearch = {}, signal?: AbortSignal) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(search)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  const query = params.toString()
  return request<ListingPage>(query ? `/listings?${query}` : '/listings', { signal })
}

export const getListing = (id: string) => request<ApiListing>(listingPath(id))

export const getMyListings = (token: string) =>
  request<ItemsResponse<ApiListing>>('/users/me/listings', { token })

export const createListing = (token: string, body: ListingInput) =>
  request<ApiListing>('/listings', { method: 'POST', body, token })

export const updateListing = (token: string, id: string, body: Partial<ListingInput>) =>
  request<ApiListing>(listingPath(id), { method: 'PATCH', body, token })

export const deleteListing = (token: string, id: string) =>
  request<void>(listingPath(id), { method: 'DELETE', token })
