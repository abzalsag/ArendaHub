import Button from '../../components/Button'
import type { UserProfileData } from './types'

interface ProfileInfoProps {
  user: UserProfileData
  onEdit: () => void
}

export default function ProfileInfo({
  user,
  onEdit,
}: ProfileInfoProps) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-4">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-100 text-3xl font-bold text-blue-600">
          {user.fullName.charAt(0).toUpperCase()}
        </div>

        <div>
          <h2 className="text-2xl font-bold">
            {user.fullName}
          </h2>
          <p className="text-gray-500">
            {user.university}
          </p>
        </div>
      </div>

      <div className="my-6 space-y-4">
        <div>
          <p className="text-sm text-gray-500">Email</p>
          <p>{user.email}</p>
        </div>

        <div>
          <p className="text-sm text-gray-500">Phone</p>
          <p>{user.phone}</p>
        </div>

        <div>
          <p className="text-sm text-gray-500">University</p>
          <p>{user.university}</p>
        </div>
      </div>

      <Button onClick={onEdit} className="w-full">
        Edit profile
      </Button>
    </div>
  )
}