
import { useState, useCallback } from 'react'
import type { NotificationItem } from './types'

export function useNotifications(
  initialNotifications: NotificationItem[] = []
) {
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(initialNotifications)

  const addNotification = useCallback(
    (notification: NotificationItem) => {
      setNotifications((previous) => [
        notification,
        ...previous.filter(
          (item) => item.id !== notification.id
        ),
      ])
    },
    []
  )

  const markAsRead = useCallback((id: string) => {
    setNotifications((previous) =>
      previous.map((item) =>
        item.id === id
          ? { ...item, isRead: true }
          : item
      )
    )
  }, [])

  const markAllAsRead = useCallback(() => {
    setNotifications((previous) =>
      previous.map((item) => ({
        ...item,
        isRead: true,
      }))
    )
  }, [])

  const unreadCount = notifications.filter(
    (item) => !item.isRead
  ).length

  return {
    notifications,
    unreadCount,
    addNotification,
    markAsRead,
    markAllAsRead,
  }
}
