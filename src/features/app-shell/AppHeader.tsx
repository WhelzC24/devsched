import type { Ref } from 'react'
import { Bell, HelpCircle, Info, LogOut, Menu, Settings, User } from 'lucide-react'
import DevSchedIcon from '@/components/DevSchedIcon'
import { Avatar } from '@/components/base/avatar/avatar'
import { Dropdown } from '@/components/base/dropdown/dropdown'

type AppHeaderProps = {
  displayName: string
  roleSubtitle: string
  avatarUrl?: string | null
  email?: string
  unreadCount: number
  menuOpen: boolean
  menuButtonRef: Ref<HTMLButtonElement>
  onOpenMenu: () => void
  onHome: () => void
  onNotifications: () => void
  onNavigate: (path: string) => void
  onSignOut: () => void
  signingOut: boolean
  navigationAccessibility: { inert: boolean; 'aria-hidden': boolean }
}

export function AppHeader({ displayName, roleSubtitle, avatarUrl, email, unreadCount,
  menuOpen, menuButtonRef, onOpenMenu, onHome, onNotifications, onNavigate,
  onSignOut, signingOut, navigationAccessibility }: AppHeaderProps) {
  const initials = displayName.trim().split(/\s+/).map(word => word[0]).slice(0, 2).join('').toUpperCase()
  return <header data-ds-ui="" className="ds-topbar" {...navigationAccessibility}>
    <button ref={menuButtonRef} type="button" className="ds-icon-button ds-mobile-menu-trigger"
      aria-label="Open navigation menu" aria-expanded={menuOpen} onClick={onOpenMenu}>
      <Menu size={20} aria-hidden="true" />
    </button>
    <button type="button" onClick={onHome} aria-label="DevSched home" className="ds-brand">
      <span className="ds-brand-mark"><DevSchedIcon size={26} variant="white" /></span>
      <span>DevSched</span>
    </button>
    <div className="ds-account-tools">
      <button type="button" className="ds-icon-button" onClick={onNotifications}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        data-tour-target="notification-center">
        <Bell size={20} aria-hidden="true" />
        {unreadCount > 0 && <span className="ds-notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      <Dropdown.Root>
        <Dropdown.Trigger className="ds-profile-trigger" aria-label={`Open profile menu - ${initials} ${displayName}, ${roleSubtitle}`}>
          <Avatar size="sm" src={avatarUrl} alt="" initials={initials} />{' '}
          <span className="ds-profile-label"><span>{displayName}</span>{' '}<small>{roleSubtitle}</small></span>
        </Dropdown.Trigger>
        <Dropdown.Popover placement="bottom right">
          <div className="ds-profile-summary"><strong>{displayName}</strong><span>{email}</span></div>
          <Dropdown.Menu onAction={key => {
            if (key === 'profile') onNavigate('/profile')
            else if (key === 'preferences') onNavigate('/preferences')
            else if (key === 'help') onNavigate('/help')
            else if (key === 'about') onNavigate('/about')
            else if (key === 'signout') onSignOut()
          }}>
            <Dropdown.Item id="profile" icon={User}>Profile</Dropdown.Item>
            <Dropdown.Item id="preferences" icon={Settings}>Preferences</Dropdown.Item>
            <Dropdown.Item id="help" icon={HelpCircle}>Help</Dropdown.Item>
            <Dropdown.Item id="about" icon={Info}>About</Dropdown.Item>
            <Dropdown.Separator />
            <Dropdown.Item id="signout" icon={LogOut} isDisabled={signingOut}>Sign out</Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown.Root>
    </div>
  </header>
}
