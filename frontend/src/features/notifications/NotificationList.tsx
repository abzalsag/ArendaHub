
import { useState } from 'react'
import Button from '../../components/Button'
import NotificationCard from './NotificationCard'
import type { NotificationItem } from './types'

interface NotificationListProps {
  notifications: NotificationItem[]
  onRead: (id: string) => void
  onReadAll: () => void
  isLoading?: boolean
  error?: string
}

export default function NotificationList({
  notifications,
  onRead,
  onReadAll,
  isLoading = false,
  error,
}: NotificationListProps) {
  const [filter, setFilter] = useState<'all' | 'unread'>('all')

  const unreadCount = notifications.filter(
    (item) => !item.isRead
  ).length

  const filteredNotifications =
    filter === 'unread'
      ? notifications.filter((item) => !item.isRead)
      : notifications

  return (
    <section className="mx-auto max-w-4xl p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Notifications
          </h1>

          <p className="mt-2 text-gray-500">
            {unreadCount} unread notifications
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={onReadAll}
          disabled={unreadCount === 0 || isLoading}
        >
          Mark all as read
        </Button>
      </div>

      <div className="mb-6 flex gap-3">
        <Button
          variant={filter === 'all' ? 'primary' : 'secondary'}
          onClick={() => setFilter('all')}
        >
          All
        </Button>

        <Button
          variant={filter === 'unread' ? 'primary' : 'secondary'}
          onClick={() => setFilter('unread')}
        >
          Unread ({unreadCount})
        </Button>
      </div>

      {isLoading ? (
        <p role="status" className="py-10 text-center">
          Loading notifications...
        </p>
      ) : error ? (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-600">
          {error}
        </p>
      ) : filteredNotifications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center">
          <h3 className="font-semibold">
            No notifications
          </h3>
          <p className="mt-2 text-gray-500">
            You are all caught up.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredNotifications.map((notification) => (
            <NotificationCard
              key={notification.id}
              notification={notification}
              onRead={onRead}
            />
          ))}
        </div>
      )}
    </section>
  )
}
