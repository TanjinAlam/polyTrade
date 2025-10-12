import React, { createContext, useContext, useState, useEffect } from 'react'

interface Notification {
    id: string
    type: 'success' | 'error' | 'warning' | 'info'
    title: string
    message: string
    duration?: number
    actions?: Array<{
        label: string
        onClick: () => void
        style?: 'primary' | 'secondary'
    }>
    persistent?: boolean
}

interface NotificationContextType {
    notifications: Notification[]
    addNotification: (notification: Omit<Notification, 'id'>) => string
    removeNotification: (id: string) => void
    clearAll: () => void
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined)

/**
 * Notification Provider with XSS and memory issues
 */
export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [notifications, setNotifications] = useState<Notification[]>([])

    // Issue: No limit on notifications - memory can grow indefinitely
    const addNotification = (notification: Omit<Notification, 'id'>) => {
        const id = Math.random().toString(36).substring(7) // Issue: Not cryptographically secure
        
        const newNotification: Notification = {
            ...notification,
            id,
            duration: notification.duration || 5000
        }

        // Issue: No sanitization of title or message - XSS vulnerability
        setNotifications(prev => [...prev, newNotification])

        // Issue: Multiple timers can cause memory leaks
        if (!notification.persistent) {
            setTimeout(() => {
                removeNotification(id)
            }, newNotification.duration)
        }

        return id
    }

    const removeNotification = (id: string) => {
        setNotifications(prev => prev.filter(n => n.id !== id))
    }

    const clearAll = () => {
        setNotifications([])
        // Issue: Doesn't clear pending timeouts
    }

    return (
        <NotificationContext.Provider value={{
            notifications,
            addNotification,
            removeNotification,
            clearAll
        }}>
            {children}
            <NotificationContainer />
        </NotificationContext.Provider>
    )
}

/**
 * Notification Container with rendering issues
 */
const NotificationContainer: React.FC = () => {
    const { notifications, removeNotification } = useNotifications()

    return (
        <div style={{
            position: 'fixed',
            top: 20,
            right: 20,
            zIndex: 9999,
            maxWidth: 400
        }}>
            {notifications.map(notification => (
                <NotificationItem 
                    key={notification.id} 
                    notification={notification}
                    onRemove={() => removeNotification(notification.id)}
                />
            ))}
        </div>
    )
}

/**
 * Notification Item with XSS vulnerabilities
 */
const NotificationItem: React.FC<{
    notification: Notification
    onRemove: () => void
}> = ({ notification, onRemove }) => {
    const [isVisible, setIsVisible] = useState(false)

    useEffect(() => {
        // Issue: No cleanup of animation timeout
        const timer = setTimeout(() => setIsVisible(true), 100)
        
        // Missing cleanup
    }, [])

    const getBackgroundColor = (type: string) => {
        switch (type) {
            case 'success': return '#4CAF50'
            case 'error': return '#F44336'
            case 'warning': return '#FF9800'
            case 'info': return '#2196F3'
            default: return '#757575'
        }
    }

    return (
        <div
            style={{
                backgroundColor: getBackgroundColor(notification.type),
                color: 'white',
                padding: '16px',
                marginBottom: '8px',
                borderRadius: '4px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                transform: isVisible ? 'translateX(0)' : 'translateX(100%)',
                transition: 'transform 0.3s ease-in-out',
                position: 'relative'
            }}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                    {/* Issue: Direct HTML rendering without sanitization */}
                    <h4 
                        style={{ margin: '0 0 8px 0', fontSize: '16px', fontWeight: 'bold' }}
                        dangerouslySetInnerHTML={{ __html: notification.title }}
                    />
                    
                    {/* Issue: Another XSS vulnerability */}
                    <div 
                        style={{ fontSize: '14px', lineHeight: '1.4' }}
                        dangerouslySetInnerHTML={{ __html: notification.message }}
                    />
                    
                    {/* Issue: Action buttons without proper event handling */}
                    {notification.actions && (
                        <div style={{ marginTop: '12px' }}>
                            {notification.actions.map((action, index) => (
                                <button
                                    key={index}
                                    onClick={() => {
                                        action.onClick()
                                        // Issue: No error handling for action clicks
                                    }}
                                    style={{
                                        backgroundColor: action.style === 'primary' ? 'rgba(255,255,255,0.2)' : 'transparent',
                                        border: '1px solid rgba(255,255,255,0.3)',
                                        color: 'white',
                                        padding: '4px 8px',
                                        marginRight: '8px',
                                        borderRadius: '2px',
                                        cursor: 'pointer',
                                        fontSize: '12px'
                                    }}
                                >
                                    {action.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
                
                <button
                    onClick={onRemove}
                    style={{
                        background: 'none',
                        border: 'none',
                        color: 'white',
                        fontSize: '18px',
                        cursor: 'pointer',
                        padding: '0',
                        marginLeft: '8px'
                    }}
                >
                    ×
                </button>
            </div>
        </div>
    )
}

/**
 * Hook to use notifications
 */
export const useNotifications = () => {
    const context = useContext(NotificationContext)
    if (!context) {
        throw new Error('useNotifications must be used within NotificationProvider')
    }
    return context
}

/**
 * Utility functions with security issues
 */
export const notificationUtils = {
    // Issue: No input validation or sanitization
    success: (title: string, message: string) => {
        const { addNotification } = useNotifications() // Issue: Can't use hooks here
        return addNotification({
            type: 'success',
            title,
            message
        })
    },

    error: (title: string, message: string, persistent = true) => {
        const { addNotification } = useNotifications() // Issue: Can't use hooks here
        return addNotification({
            type: 'error',
            title,
            message,
            persistent
        })
    },

    // Issue: HTML injection helper - dangerous
    html: (title: string, htmlMessage: string) => {
        const { addNotification } = useNotifications() // Issue: Can't use hooks here
        return addNotification({
            type: 'info',
            title,
            message: htmlMessage // Issue: No sanitization
        })
    },

    // Issue: Batch notifications without rate limiting
    batch: (notifications: Array<Omit<Notification, 'id'>>) => {
        const { addNotification } = useNotifications() // Issue: Can't use hooks here
        const ids: string[] = []
        
        // Issue: No limit on batch size
        notifications.forEach(notification => {
            ids.push(addNotification(notification))
        })
        
        return ids
    }
}

/**
 * Higher-order component with notification capabilities
 */
export const withNotifications = <P extends object>(
    Component: React.ComponentType<P & { notify: NotificationContextType }>
) => {
    return (props: P) => {
        const notifications = useNotifications()
        
        // Issue: Component gets re-created on every notification change
        return <Component {...props} notify={notifications} />
    }
}