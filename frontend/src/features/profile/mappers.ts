import type { ApiListing, ApiUser } from '../../api/types'
import type { UserProduct, UserProfileData } from './types'

// The API has no university field yet, so it stays empty for real accounts.
export const toUserProfile = (user: ApiUser): UserProfileData => ({
  fullName: user.full_name,
  email: user.email,
  phone: user.phone,
  university: '',
})

export const toUserProduct = (listing: ApiListing): UserProduct => ({
  id: listing.id,
  title: listing.title,
  pricePerDay: listing.price_per_day,
})
