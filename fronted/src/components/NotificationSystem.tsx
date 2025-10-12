import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react'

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
    createdAt: number
    persistent?: boolean
}}



interface NotificationContextType {interface NotificationContextType {

    notifications: Notification[]    notifications: Notification[]

    addNotification: (notification: Omit<Notification, 'id' | 'createdAt'>) => string    addNotification: (notification: Omit<Notification, 'id'>) => string

    removeNotification: (id: string) => void    removeNotification: (id: string) => void

    clearAllNotifications: () => void    clearAll: () => void

    markAsRead: (id: string) => void}

    getUnreadCount: () => number

}const NotificationContext = createContext<NotificationContextType | undefined>(undefined)



const NotificationContext = createContext<NotificationContextType | null>(null)/**

 * Notification Provider with XSS and memory issues

/** */

 * Notification system with complex state management issuesexport const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {

 */    const [notifications, setNotifications] = useState<Notification[]>([])

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {

    const [notifications, setNotifications] = useState<Notification[]>([])    // Issue: No limit on notifications - memory can grow indefinitely

        const addNotification = (notification: Omit<Notification, 'id'>) => {

    // Issue: Multiple refs tracking state without synchronization        const id = Math.random().toString(36).substring(7) // Issue: Not cryptographically secure

    const timeoutRefs = useRef<Map<string, NodeJS.Timeout>>(new Map())        

    const notificationQueue = useRef<Notification[]>([])        const newNotification: Notification = {

    const isProcessingQueue = useRef(false)            ...notification,

    const readNotifications = useRef<Set<string>>(new Set())            id,

            duration: notification.duration || 5000

    /**        }

     * Generate notification ID with collision potential

     */        // Issue: No sanitization of title or message - XSS vulnerability

    const generateId = useCallback((): string => {        setNotifications(prev => [...prev, newNotification])

        // Issue: ID generation has collision potential

        return Date.now().toString() + Math.random().toString(36).substr(2, 5)        // Issue: Multiple timers can cause memory leaks

    }, [])        if (!notification.persistent) {

            setTimeout(() => {

    /**                removeNotification(id)

     * Add notification with queuing and timing issues            }, newNotification.duration)

     */        }

    const addNotification = useCallback((

        notificationData: Omit<Notification, 'id' | 'createdAt'>        return id

    ): string => {    }

        const id = generateId()

        const notification: Notification = {    const removeNotification = (id: string) => {

            ...notificationData,        setNotifications(prev => prev.filter(n => n.id !== id))

            id,    }

            createdAt: Date.now(),

            duration: notificationData.duration || 5000    const clearAll = () => {

        }        setNotifications([])

        // Issue: Doesn't clear pending timeouts

        // Issue: Duplicate notification check has race conditions    }

        const isDuplicate = notifications.some(n => 

            n.title === notification.title &&     return (

            n.message === notification.message &&        <NotificationContext.Provider value={{

            n.type === notification.type &&            notifications,

            Date.now() - n.createdAt < 2000 // Issue: Time-based duplicate detection is unreliable            addNotification,

        )            removeNotification,

            clearAll

        if (isDuplicate) {        }}>

            // Issue: Duplicate handling might miss rapid fire notifications            {children}

            return notifications.find(n =>             <NotificationContainer />

                n.title === notification.title && n.message === notification.message        </NotificationContext.Provider>

            )?.id || ''    )

        }}



        // Issue: Queue processing has race conditions/**

        if (notifications.length >= 5) { * Notification Container with rendering issues

            notificationQueue.current.push(notification) */

            processQueue() // Issue: Queue processing called synchronouslyconst NotificationContainer: React.FC = () => {

            return id    const { notifications, removeNotification } = useNotifications()

        }

    return (

        // Issue: State update and timeout setup have timing issues        <div style={{

        setNotifications(prev => {            position: 'fixed',

            // Issue: Notification limit check happens after state update starts            top: 20,

            if (prev.length >= 10) {            right: 20,

                // Issue: Old notifications removed without clearing timeouts            zIndex: 9999,

                return [...prev.slice(1), notification]            maxWidth: 400

            }        }}>

            return [...prev, notification]            {notifications.map(notification => (

        })                <NotificationItem 

                    key={notification.id} 

        // Issue: Timeout setup happens after state update, creating race conditions                    notification={notification}

        if (!notification.persistent && notification.duration > 0) {                    onRemove={() => removeNotification(notification.id)}

            const timeoutId = setTimeout(() => {                />

                removeNotification(id)            ))}

            }, notification.duration)        </div>

                )

            timeoutRefs.current.set(id, timeoutId)}

        }

/**

        return id * Notification Item with XSS vulnerabilities

    }, [notifications, generateId]) */

const NotificationItem: React.FC<{

    /**    notification: Notification

     * Remove notification with cleanup issues    onRemove: () => void

     */}> = ({ notification, onRemove }) => {

    const removeNotification = useCallback((id: string) => {    const [isVisible, setIsVisible] = useState(false)

        // Issue: Timeout cleanup might happen after timeout already fired

        const timeoutId = timeoutRefs.current.get(id)    useEffect(() => {

        if (timeoutId) {        // Issue: No cleanup of animation timeout

            clearTimeout(timeoutId)        const timer = setTimeout(() => setIsVisible(true), 100)

            timeoutRefs.current.delete(id)        

        }        // Missing cleanup

    }, [])

        // Issue: State update doesn't check if notification exists

        setNotifications(prev => prev.filter(n => n.id !== id))    const getBackgroundColor = (type: string) => {

        switch (type) {

        // Issue: Read status cleanup happens regardless of notification existence            case 'success': return '#4CAF50'

        readNotifications.current.delete(id)            case 'error': return '#F44336'

            case 'warning': return '#FF9800'

        // Issue: Queue processing triggered on every removal            case 'info': return '#2196F3'

        processQueue()            default: return '#757575'

    }, [])        }

    }

    /**

     * Process notification queue with race condition issues    return (

     */        <div

    const processQueue = useCallback(() => {            style={{

        // Issue: Race condition in queue processing flag                backgroundColor: getBackgroundColor(notification.type),

        if (isProcessingQueue.current || notificationQueue.current.length === 0) {                color: 'white',

            return                padding: '16px',

        }                marginBottom: '8px',

                borderRadius: '4px',

        isProcessingQueue.current = true                boxShadow: '0 2px 8px rgba(0,0,0,0.15)',

                transform: isVisible ? 'translateX(0)' : 'translateX(100%)',

        // Issue: Queue processing doesn't check current notification count                transition: 'transform 0.3s ease-in-out',

        setTimeout(() => {                position: 'relative'

            setNotifications(prev => {            }}

                if (prev.length < 5 && notificationQueue.current.length > 0) {        >

                    const nextNotification = notificationQueue.current.shift()!            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>

                                    <div style={{ flex: 1 }}>

                    // Issue: Timeout setup in async context                    {/* Issue: Direct HTML rendering without sanitization */}

                    if (!nextNotification.persistent && nextNotification.duration > 0) {                    <h4 

                        const timeoutId = setTimeout(() => {                        style={{ margin: '0 0 8px 0', fontSize: '16px', fontWeight: 'bold' }}

                            removeNotification(nextNotification.id)                        dangerouslySetInnerHTML={{ __html: notification.title }}

                        }, nextNotification.duration)                    />

                                            

                        timeoutRefs.current.set(nextNotification.id, timeoutId)                    {/* Issue: Another XSS vulnerability */}

                    }                    <div 

                                            style={{ fontSize: '14px', lineHeight: '1.4' }}

                    return [...prev, nextNotification]                        dangerouslySetInnerHTML={{ __html: notification.message }}

                }                    />

                return prev                    

            })                    {/* Issue: Action buttons without proper event handling */}

                    {notification.actions && (

            isProcessingQueue.current = false                        <div style={{ marginTop: '12px' }}>

                                        {notification.actions.map((action, index) => (

            // Issue: Recursive queue processing without limit                                <button

            if (notificationQueue.current.length > 0) {                                    key={index}

                processQueue()                                    onClick={() => {

            }                                        action.onClick()

        }, 100) // Issue: Arbitrary delay                                        // Issue: No error handling for action clicks

    }, [removeNotification])                                    }}

                                    style={{

    /**                                        backgroundColor: action.style === 'primary' ? 'rgba(255,255,255,0.2)' : 'transparent',

     * Clear all notifications with incomplete cleanup                                        border: '1px solid rgba(255,255,255,0.3)',

     */                                        color: 'white',

    const clearAllNotifications = useCallback(() => {                                        padding: '4px 8px',

        // Issue: Timeouts cleared but map not emptied atomically                                        marginRight: '8px',

        timeoutRefs.current.forEach((timeoutId) => {                                        borderRadius: '2px',

            clearTimeout(timeoutId)                                        cursor: 'pointer',

        })                                        fontSize: '12px'

        timeoutRefs.current.clear()                                    }}

                                >

        // Issue: State and refs cleared separately, creating timing window                                    {action.label}

        setNotifications([])                                </button>

        readNotifications.current.clear()                            ))}

                                </div>

        // Issue: Queue not cleared when clearing all notifications                    )}

        // notificationQueue.current = [] // Missing line                </div>

    }, [])                

                <button

    /**                    onClick={onRemove}

     * Mark notification as read with state synchronization issues                    style={{

     */                        background: 'none',

    const markAsRead = useCallback((id: string) => {                        border: 'none',

        // Issue: Read status tracked separately from notification state                        color: 'white',

        readNotifications.current.add(id)                        fontSize: '18px',

                        cursor: 'pointer',

        // Issue: No validation if notification exists before marking as read                        padding: '0',

        // Issue: No state update to trigger re-renders                        marginLeft: '8px'

    }, [])                    }}

                >

    /**                    ×

     * Get unread notification count with stale data issues                </button>

     */            </div>

    const getUnreadCount = useCallback((): number => {        </div>

        // Issue: Count calculation based on potentially stale ref data    )

        return notifications.filter(n => !readNotifications.current.has(n.id)).length}

    }, [notifications])

/**

    /** * Hook to use notifications

     * Auto-mark notifications as read with timing issues */

     */export const useNotifications = () => {

    useEffect(() => {    const context = useContext(NotificationContext)

        const autoMarkAsRead = () => {    if (!context) {

            notifications.forEach(notification => {        throw new Error('useNotifications must be used within NotificationProvider')

                // Issue: Auto-read timing is hardcoded and might conflict with user actions    }

                if (Date.now() - notification.createdAt > 10000) {    return context

                    markAsRead(notification.id)}

                }

            })/**

        } * Utility functions with security issues

 */

        // Issue: Auto-read runs on every notification changeexport const notificationUtils = {

        autoMarkAsRead()    // Issue: No input validation or sanitization

    }, [notifications, markAsRead])    success: (title: string, message: string) => {

        const { addNotification } = useNotifications() // Issue: Can't use hooks here

    /**        return addNotification({

     * Cleanup effect with incomplete cleanup            type: 'success',

     */            title,

    useEffect(() => {            message

        return () => {        })

            // Issue: Only timeouts cleared on unmount, not queue or read status    },

            timeoutRefs.current.forEach((timeoutId) => {

                clearTimeout(timeoutId)    error: (title: string, message: string, persistent = true) => {

            })        const { addNotification } = useNotifications() // Issue: Can't use hooks here

        }        return addNotification({

    }, [])            type: 'error',

            title,

    const contextValue: NotificationContextType = {            message,

        notifications,            persistent

        addNotification,        })

        removeNotification,    },

        clearAllNotifications,

        markAsRead,    // Issue: HTML injection helper - dangerous

        getUnreadCount    html: (title: string, htmlMessage: string) => {

    }        const { addNotification } = useNotifications() // Issue: Can't use hooks here

        return addNotification({

    return (            type: 'info',

        <NotificationContext.Provider value={contextValue}>            title,

            {children}            message: htmlMessage // Issue: No sanitization

        </NotificationContext.Provider>        })

    )    },

}

    // Issue: Batch notifications without rate limiting

/**    batch: (notifications: Array<Omit<Notification, 'id'>>) => {

 * Hook to use notification context with error handling issues        const { addNotification } = useNotifications() // Issue: Can't use hooks here

 */        const ids: string[] = []

export const useNotifications = (): NotificationContextType => {        

    const context = useContext(NotificationContext)        // Issue: No limit on batch size

            notifications.forEach(notification => {

    // Issue: Error handling doesn't provide fallback functionality            ids.push(addNotification(notification))

    if (!context) {        })

        throw new Error('useNotifications must be used within a NotificationProvider')        

    }        return ids

        }

    return context}

}

/**

/** * Higher-order component with notification capabilities

 * Notification display component with rendering and performance issues */

 */export const withNotifications = <P extends object>(

export const NotificationContainer: React.FC = () => {    Component: React.ComponentType<P & { notify: NotificationContextType }>

    const { notifications, removeNotification, markAsRead } = useNotifications()) => {

    const containerRef = useRef<HTMLDivElement>(null)    return (props: P) => {

        const notifications = useNotifications()

    /**        

     * Handle notification click with event handling issues        // Issue: Component gets re-created on every notification change

     */        return <Component {...props} notify={notifications} />

    const handleNotificationClick = useCallback((notification: Notification) => {    }

        // Issue: Click handling doesn't prevent event bubbling}
        markAsRead(notification.id)

        // Issue: Action execution happens without error handling
        if (notification.action) {
            notification.action.onClick()
        }
    }, [markAsRead])

    /**
     * Handle notification dismiss with state consistency issues
     */
    const handleDismiss = useCallback((e: React.MouseEvent, notificationId: string) => {
        e.stopPropagation()
        
        // Issue: Dismiss animation not coordinated with state removal
        removeNotification(notificationId)
    }, [removeNotification])

    /**
     * Auto-scroll effect with performance issues
     */
    useEffect(() => {
        // Issue: Scroll behavior runs on every notification change
        if (containerRef.current && notifications.length > 0) {
            containerRef.current.scrollTop = containerRef.current.scrollHeight
        }
    }, [notifications])

    /**
     * Keyboard navigation with accessibility issues
     */
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            // Issue: Keyboard handling doesn't check if notifications are focused
            if (event.key === 'Escape') {
                // Issue: ESC key removes all notifications without confirmation
                removeNotification(notifications[notifications.length - 1]?.id)
            }
            
            if (event.key === 'Enter') {
                // Issue: Enter key handling assumes last notification has action
                const lastNotification = notifications[notifications.length - 1]
                if (lastNotification?.action) {
                    lastNotification.action.onClick()
                }
            }
        }

        // Issue: Event listener added without cleanup check
        document.addEventListener('keydown', handleKeyDown)
        
        return () => {
            document.removeEventListener('keydown', handleKeyDown)
        }
    }, [notifications, removeNotification])

    return (
        <div 
            ref={containerRef}
            className="fixed top-4 right-4 z-50 max-w-sm space-y-2 max-h-96 overflow-y-auto"
        >
            {notifications.map((notification) => (
                <div
                    key={notification.id}
                    className={`
                        p-4 rounded-lg shadow-lg cursor-pointer transition-all duration-300
                        ${notification.type === 'success' ? 'bg-green-500 text-white' : ''}
                        ${notification.type === 'error' ? 'bg-red-500 text-white' : ''}
                        ${notification.type === 'warning' ? 'bg-yellow-500 text-black' : ''}
                        ${notification.type === 'info' ? 'bg-blue-500 text-white' : ''}
                    `}
                    onClick={() => handleNotificationClick(notification)}
                >
                    <div className="flex justify-between items-start">
                        <div className="flex-1">
                            <h4 className="font-semibold text-sm">{notification.title}</h4>
                            <p className="text-sm mt-1">{notification.message}</p>
                            
                            {notification.action && (
                                <button
                                    className="mt-2 px-3 py-1 bg-white bg-opacity-20 rounded text-sm hover:bg-opacity-30"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        notification.action!.onClick()
                                    }}
                                >
                                    {notification.action.label}
                                </button>
                            )}
                        </div>
                        
                        {!notification.persistent && (
                            <button
                                className="ml-2 text-white hover:text-gray-200"
                                onClick={(e) => handleDismiss(e, notification.id)}
                            >
                                ×
                            </button>
                        )}
                    </div>
                </div>
            ))}
        </div>
    )
}