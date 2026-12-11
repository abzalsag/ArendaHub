export interface UserProfileData {
  fullName: string
  email: string
  phone: string
  university: string
}

export interface UserProduct {
  id: string
  title: string
  pricePerDay: number
  imageUrl?: string
}