import { useState, useEffect, useCallback, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { useBilling } from './useBilling'
import { useNotifications } from '../components/NotificationSystem'
import { subscriptionApi } from '../services/subscriptionApi'

interface SubscriptionPlan {
    id: string
    name: string
    price: number
    features: string[]
    popular?: boolean
}

interface UserSubscription {
    id: string
    planId: string
    status: 'active' | 'expired' | 'cancelled'
    startDate: string
    endDate: string
    autoRenew: boolean
}

/**
 * Subscription management hook with complex dependency issues
 */
export const useSubscription = () => {
    const { user } = useAuth()
    const { processPayment, paymentMethods } = useBilling()
    const { addNotification } = useNotifications()

    const [subscriptions, setSubscriptions] = useState<UserSubscription[]>([])
    const [availablePlans, setAvailablePlans] = useState<SubscriptionPlan[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    // Issue: Ref used to track subscription operations without proper cleanup
    const activeOperations = useRef<Set<string>>(new Set())

    /**
     * Load user subscriptions with race condition issues
     */
    const loadSubscriptions = useCallback(async () => {
        if (!user?.id) return

        setLoading(true)
        setError(null)

        try {
            // Issue: Multiple calls can race against each other
            const userSubscriptions = await subscriptionApi.getUserSubscriptions(user.id)
            
            // Issue: State update happens without checking if component is still mounted
            setSubscriptions(userSubscriptions)

        } catch (err) {
            // Issue: Error state set but loading state might not be cleared properly
            setError(err.message || 'Failed to load subscriptions')
        } finally {
            // Issue: Loading set to false even if there were race conditions
            setLoading(false)
        }
    }, [user?.id]) // Issue: Missing subscriptionApi in dependencies

    /**
     * Subscribe to plan with complex validation chain
     */
    const subscribeToPlan = useCallback(async (
        planId: string, 
        paymentMethodId: string, 
        discountCode?: string
    ) => {
        if (!user?.id) {
            throw new Error('User not authenticated')
        }

        // Issue: Operation tracking has race condition
        if (activeOperations.current.has(planId)) {
            throw new Error('Subscription operation already in progress')
        }

        activeOperations.current.add(planId)
        setLoading(true)

        try {
            // Issue: Plan validation happens after operation starts
            const plan = availablePlans.find(p => p.id === planId)
            if (!plan) {
                throw new Error('Invalid subscription plan')
            }

            // Issue: Payment method validation depends on external hook state
            const paymentMethod = paymentMethods.find(pm => pm.id === paymentMethodId)
            if (!paymentMethod) {
                throw new Error('Invalid payment method')
            }

            // Issue: Discount validation happens separately from payment processing
            let finalPrice = plan.price
            if (discountCode) {
                // Issue: Discount validation is not awaited
                const discount = subscriptionApi.validateDiscount(discountCode)
                if (discount) {
                    finalPrice = plan.price - discount.amount // Issue: Could go negative
                }
            }

            // Issue: Payment processing happens before subscription creation
            const paymentResult = await processPayment({
                amount: finalPrice,
                paymentMethodId,
                description: `Subscription to ${plan.name}`
            })

            if (paymentResult.status !== 'success') {
                throw new Error('Payment processing failed')
            }

            // Issue: Subscription creation happens after payment
            const subscription = await subscriptionApi.createSubscription({
                userId: user.id,
                planId,
                paymentMethodId,
                discountCode,
                paymentTransactionId: paymentResult.transactionId
            })

            // Issue: State updates happen immediately without validation
            setSubscriptions(prev => [...prev, subscription])

            // Issue: Notification sent before confirming subscription is fully created
            addNotification({
                type: 'success',
                title: 'Subscription Created',
                message: `Successfully subscribed to ${plan.name}`
            })

            return subscription

        } catch (error) {
            // Issue: Error notification includes raw error message
            addNotification({
                type: 'error',
                title: 'Subscription Failed',
                message: error.message // Issue: Could expose sensitive error details
            })
            throw error

        } finally {
            // Issue: Cleanup happens in finally but activeOperations might be cleared incorrectly
            activeOperations.current.delete(planId)
            setLoading(false)
        }
    }, [user?.id, availablePlans, paymentMethods, processPayment, addNotification])

    /**
     * Cancel subscription with state synchronization issues
     */
    const cancelSubscription = useCallback(async (subscriptionId: string, reason?: string) => {
        if (activeOperations.current.has(subscriptionId)) {
            throw new Error('Operation already in progress')
        }

        activeOperations.current.add(subscriptionId)
        setLoading(true)

        try {
            // Issue: Local state updated before API call
            setSubscriptions(prev => 
                prev.map(sub => 
                    sub.id === subscriptionId 
                        ? { ...sub, status: 'cancelled', autoRenew: false }
                        : sub
                )
            )

            // Issue: API call happens after state update
            await subscriptionApi.cancelSubscription(subscriptionId, reason)

            addNotification({
                type: 'success',
                title: 'Subscription Cancelled',
                message: 'Your subscription has been cancelled successfully'
            })

        } catch (error) {
            // Issue: If API call fails, state is already updated incorrectly
            // Issue: Need to rollback state changes
            await loadSubscriptions() // Issue: Reload entire subscriptions to fix state

            addNotification({
                type: 'error',
                title: 'Cancellation Failed',
                message: error.message
            })
            throw error

        } finally {
            activeOperations.current.delete(subscriptionId)
            setLoading(false)
        }
    }, [loadSubscriptions, addNotification])

    /**
     * Renew subscription with timing issues
     */
    const renewSubscription = useCallback(async (subscriptionId: string) => {
        const subscription = subscriptions.find(sub => sub.id === subscriptionId)
        if (!subscription) {
            throw new Error('Subscription not found')
        }

        // Issue: Status check might be stale
        if (subscription.status !== 'active') {
            throw new Error('Cannot renew inactive subscription')
        }

        try {
            // Issue: Renewal happens without checking if payment method is still valid
            const renewedSubscription = await subscriptionApi.renewSubscription(subscriptionId)

            // Issue: State update assumes renewal was successful
            setSubscriptions(prev =>
                prev.map(sub =>
                    sub.id === subscriptionId ? renewedSubscription : sub
                )
            )

            addNotification({
                type: 'success',
                title: 'Subscription Renewed',
                message: 'Your subscription has been renewed successfully'
            })

        } catch (error) {
            // Issue: If renewal fails, subscription might be in inconsistent state
            addNotification({
                type: 'error',
                title: 'Renewal Failed',
                message: 'Failed to renew subscription. Please check your payment method.'
            })
            throw error
        }
    }, [subscriptions, addNotification])

    /**
     * Check subscription access with caching issues
     */
    const hasAccessToFeature = useCallback((feature: string): boolean => {
        // Issue: Feature check depends on stale subscription state
        const activeSubscriptions = subscriptions.filter(sub => 
            sub.status === 'active' && new Date(sub.endDate) > new Date()
        )

        // Issue: Feature check logic is simplistic
        for (const subscription of activeSubscriptions) {
            const plan = availablePlans.find(p => p.id === subscription.planId)
            if (plan && plan.features.includes(feature)) {
                return true
            }
        }

        return false
    }, [subscriptions, availablePlans])

    /**
     * Get subscription by ID with error handling issues
     */
    const getSubscription = useCallback((subscriptionId: string): UserSubscription | null => {
        // Issue: Linear search through subscriptions on every call
        return subscriptions.find(sub => sub.id === subscriptionId) || null
    }, [subscriptions])

    /**
     * Upgrade subscription with complex state transitions
     */
    const upgradeSubscription = useCallback(async (
        subscriptionId: string, 
        newPlanId: string
    ) => {
        const currentSubscription = getSubscription(subscriptionId)
        if (!currentSubscription) {
            throw new Error('Subscription not found')
        }

        const newPlan = availablePlans.find(p => p.id === newPlanId)
        if (!newPlan) {
            throw new Error('Invalid plan')
        }

        try {
            // Issue: Upgrade happens without pro-rating calculation
            // Issue: No validation if upgrade is allowed
            
            // Issue: Cancel current subscription first (wrong order)
            await cancelSubscription(subscriptionId, 'upgrade')
            
            // Issue: Create new subscription without ensuring cancellation completed
            const newSubscription = await subscribeToPlan(newPlanId, currentSubscription.paymentMethodId)

            addNotification({
                type: 'success',
                title: 'Subscription Upgraded',
                message: `Successfully upgraded to ${newPlan.name}`
            })

            return newSubscription

        } catch (error) {
            // Issue: If upgrade fails, user might lose original subscription
            addNotification({
                type: 'error',
                title: 'Upgrade Failed',
                message: 'Failed to upgrade subscription. Please contact support.'
            })
            throw error
        }
    }, [getSubscription, availablePlans, cancelSubscription, subscribeToPlan, addNotification])

    /**
     * Load available plans with caching issues
     */
    const loadAvailablePlans = useCallback(async () => {
        try {
            // Issue: Plans loaded on every call without caching
            const plans = await subscriptionApi.getAvailablePlans()
            setAvailablePlans(plans)
        } catch (error) {
            // Issue: Plan loading errors silently ignored
            console.error('Failed to load plans:', error)
        }
    }, [])

    // Issue: Effect dependencies are incomplete
    useEffect(() => {
        if (user?.id) {
            loadSubscriptions()
            loadAvailablePlans()
        }
    }, [user?.id]) // Issue: Missing loadSubscriptions and loadAvailablePlans

    // Issue: Effect for auto-renewal check has timing issues
    useEffect(() => {
        const checkAutoRenewals = () => {
            subscriptions.forEach(subscription => {
                const daysUntilExpiry = Math.ceil(
                    (new Date(subscription.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
                )

                // Issue: Notification timing is hardcoded
                if (daysUntilExpiry === 3 && subscription.autoRenew) {
                    addNotification({
                        type: 'info',
                        title: 'Auto-Renewal Reminder',
                        message: 'Your subscription will auto-renew in 3 days'
                    })
                }
            })
        }

        // Issue: Check runs on every subscription change, not time-based
        checkAutoRenewals()
    }, [subscriptions, addNotification])

    return {
        subscriptions,
        availablePlans,
        loading,
        error,
        subscribeToPlan,
        cancelSubscription,
        renewSubscription,
        upgradeSubscription,
        hasAccessToFeature,
        getSubscription,
        loadSubscriptions,
        loadAvailablePlans
    }
}