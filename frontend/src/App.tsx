
import { useState } from 'react'
import Button from './components/Button'

import RentalBookingForm from './features/rentals/RentalBookingForm'
import RentalHistory from './features/rentals/RentalHistory'
import UserProfile from './features/profile/UserProfile'
import NotificationList from './features/notifications/NotificationList'
import { useNotifications } from './features/notifications/useNotifications'
import AIAssistant from './features/ai/AIAssistant'

import type { RentalHistoryItem } from './features/rentals/types'
import type { UserProfileData, UserProduct } from './features/profile/types'
import type { ChatMessage } from './features/ai/types'

type Page = 'rentals' | 'profile' | 'notifications' | 'ai'

function App() {
  const [page, setPage] = useState<Page>('rentals')

  const [rentals, setRentals] = useState<RentalHistoryItem[]>([])

  const [user, setUser] = useState<UserProfileData>({
    fullName: 'Alua',
    email: 'student@example.com',
    phone: '+7 700 000 00 00',
    university: 'University',
  })

  const [products] = useState<UserProduct[]>([
    {
      id: '1',
      title: 'Canon EOS 2000D',
      pricePerDay: 3000,
    },
    {
      id: '2',
      title: 'MacBook Air',
      pricePerDay: 5000,
    },
  ])

  const {
    notifications,
    unreadCount,
    addNotification,
    markAsRead,
    markAllAsRead,
  } = useNotifications([
    {
      id: 'welcome',
      title: 'Welcome to Arenda Hub!',
      message: 'Your profile is ready.',
      createdAt: new Date().toLocaleString(),
      isRead: false,
    },
  ])

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: 'Hello! Welcome to Arenda Hub Assistant. How can I help you?',
      createdAt: new Date().toLocaleTimeString(),
    },
  ])

  const [isLoading, setIsLoading] = useState(false)

  function handleBooking(dates: {
    startDate: string
    endDate: string
  }) {
    setRentals((previous) => [
      {
        id: crypto.randomUUID(),
        productName: 'Canon EOS 2000D',
        startDate: dates.startDate,
        endDate: dates.endDate,
        status: 'pending',
      },
      ...previous,
    ])

    addNotification({
      id: crypto.randomUUID(),
      title: 'Rental request created',
      message: 'Your rental request is pending confirmation in demo mode.',
      createdAt: new Date().toLocaleString(),
      isRead: false,
    })
  }

  async function handleSend(message: string) {
    if (isLoading || !message.trim()) return

    setMessages((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        role: 'user',
        content: message,
        createdAt: new Date().toLocaleTimeString(),
      },
    ])

    setIsLoading(true)

    try {
      await new Promise((resolve) => setTimeout(resolve, 1500))

      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content:
            'This is a demo response. The AI service is not connected yet.',
          createdAt: new Date().toLocaleTimeString(),
        },
      ])
    } finally {
      setIsLoading(false)
    }
  }

  const navigation: { id: Page; label: string }[] = [
    { id: 'rentals', label: 'My rentals' },
    { id: 'profile', label: 'My profile' },
    {
      id: 'notifications',
      label: `Notifications (${unreadCount})`,
    },
    { id: 'ai', label: 'AI Assistant' },
  ]

  return (
    <div className="min-h-screen bg-slate-100 text-gray-900">
      <header className="border-b border-gray-200 bg-white px-6 py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5">
          <div>
            <p className="text-2xl font-bold text-blue-600">
              Arenda Hub
            </p>

            <p className="text-sm text-gray-500">
              Student-to-Student Rental Marketplace
            </p>
          </div>

          <nav
            aria-label="Main"
            className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap"
          >
            {navigation.map((item) => (
              <Button
                key={item.id}
                variant={
                  page === item.id ? 'primary' : 'secondary'
                }
                aria-current={page === item.id ? 'page' : undefined}
                onClick={() => setPage(item.id)}
              >
                {item.label}
              </Button>
            ))}
          </nav>
        </div>
      </header>

      <div className="bg-blue-50 px-6 py-2 text-center text-sm text-blue-700">
        Demo mode — Backend integration pending
      </div>

      <main>
        {page === 'rentals' && (
          <div className="mx-auto max-w-6xl px-6 py-10">
            <h1 className="mb-2 text-3xl font-bold">
              My rentals
            </h1>

            <p className="mb-8 text-gray-500">
              Book products and manage your rental requests.
            </p>

            <div className="grid items-start gap-8 md:grid-cols-2">
              <RentalBookingForm
                productName="Canon EOS 2000D"
                onSubmit={handleBooking}
              />

              <RentalHistory rentals={rentals} />
            </div>
          </div>
        )}

        {page === 'profile' && (
          <UserProfile
            user={user}
            products={products}
            onSave={setUser}
          />
        )}

        {page === 'notifications' && (
          <NotificationList
            notifications={notifications}
            onRead={markAsRead}
            onReadAll={markAllAsRead}
          />
        )}

        {page === 'ai' && (
          <AIAssistant
            messages={messages}
            onSend={handleSend}
            isLoading={isLoading}
          />
        )}
      </main>
    </div>
  )
}

export default App
