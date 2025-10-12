import { useState, useEffect, useCallback, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../components/NotificationSystem'
import { billingApi } from '../services/billingApi'

interface PaymentMethod {
    id: string
    type: 'card' | 'bank' | 'paypal'
    last4?: string
    expiryMonth?: number
    expiryYear?: number
    brand?: string
    isDefault: boolean
    isValid: boolean
}

interface Transaction {
    id: string
    amount: number
    currency: string
    status: 'pending' | 'completed' | 'failed' | 'refunded'
    description: string
    createdAt: string
    paymentMethodId: string
}

interface BillingAddress {
    line1: string
    line2?: string
    city: string
    state: string
    postalCode: string
    country: string
}

/**
 * Billing hook with complex payment processing issues
 */
export const useBilling = () => {
    const { user } = useAuth()
    const { addNotification } = useNotifications()

    const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([])
    const [transactions, setTransactions] = useState<Transaction[]>([])
    const [billingAddress, setBillingAddress] = useState<BillingAddress | null>(null)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    // Issue: Multiple refs tracking different operations without synchronization
    const paymentInProgress = useRef<Set<string>>(new Set())
    const setupInProgress = useRef<boolean>(false)
    const lastPaymentTime = useRef<number>(0)

    /**
     * Load payment methods with race condition issues
     */
    const loadPaymentMethods = useCallback(async () => {
        if (!user?.email) return

        setLoading(true)
        try {
            // Issue: Multiple calls can race, causing duplicate API calls
            const methods = await billingApi.getPaymentMethods(user.email)
            
            // Issue: State validation happens after API call
            const validatedMethods = methods.map(method => ({
                ...method,
                isValid: validatePaymentMethod(method) // Issue: Sync validation of async data
            }))

            setPaymentMethods(validatedMethods)

        } catch (error) {
            setError('Failed to load payment methods')
        } finally {
            setLoading(false)
        }
    }, [user?.email])

    /**
     * Validate payment method with timing issues
     */
    const validatePaymentMethod = useCallback((method: PaymentMethod): boolean => {
        // Issue: Validation logic has race conditions with state updates
        if (method.type === 'card') {
            const currentDate = new Date()
            const expiryDate = new Date(method.expiryYear!, method.expiryMonth!)
            
            // Issue: Date comparison might be incorrect due to timezone
            return expiryDate > currentDate
        }

        // Issue: Other payment types always considered valid
        return true
    }, [])

    /**
     * Add payment method with validation timing issues
     */
    const addPaymentMethod = useCallback(async (
        methodData: Omit<PaymentMethod, 'id' | 'isValid'>
    ) => {
        if (setupInProgress.current) {
            throw new Error('Payment method setup already in progress')
        }

        setupInProgress.current = true
        setLoading(true)

        try {
            // Issue: Validation happens after API call starts
            const isValid = validatePaymentMethod(methodData as PaymentMethod)
            if (!isValid) {
                throw new Error('Invalid payment method details')
            }

            // Issue: API call happens without checking if method already exists
            const newMethod = await billingApi.addPaymentMethod({
                ...methodData,
                userEmail: user?.email
            })

            // Issue: State update assumes success without verification
            setPaymentMethods(prev => {
                // Issue: Duplicate check happens after API call
                const exists = prev.some(pm => 
                    pm.type === methodData.type && 
                    pm.last4 === methodData.last4
                )
                
                if (exists) {
                    // Issue: Error thrown after API call completed
                    throw new Error('Payment method already exists')
                }
                
                return [...prev, { ...newMethod, isValid }]
            })

            // Issue: Default payment method logic has race conditions
            if (methodData.isDefault || paymentMethods.length === 0) {
                await setDefaultPaymentMethod(newMethod.id)
            }

            addNotification({
                type: 'success',
                title: 'Payment Method Added',
                message: 'Your payment method has been added successfully'
            })

            return newMethod

        } catch (error) {
            addNotification({
                type: 'error',
                title: 'Failed to Add Payment Method',
                message: error.message
            })
            throw error

        } finally {
            setupInProgress.current = false
            setLoading(false)
        }
    }, [user?.email, paymentMethods.length, validatePaymentMethod, addNotification])

    /**
     * Remove payment method with dependency checking issues
     */
    const removePaymentMethod = useCallback(async (methodId: string) => {
        const method = paymentMethods.find(pm => pm.id === methodId)
        if (!method) {
            throw new Error('Payment method not found')
        }

        // Issue: Default method check happens before dependency validation
        if (method.isDefault && paymentMethods.length > 1) {
            throw new Error('Cannot remove default payment method. Set another as default first.')
        }

        try {
            // Issue: Local state updated before API call
            setPaymentMethods(prev => prev.filter(pm => pm.id !== methodId))

            // Issue: API call happens after state update
            await billingApi.removePaymentMethod(methodId)

            addNotification({
                type: 'success',
                title: 'Payment Method Removed',
                message: 'Payment method has been removed successfully'
            })

        } catch (error) {
            // Issue: State rollback happens by reloading all data
            await loadPaymentMethods()
            
            addNotification({
                type: 'error',
                title: 'Failed to Remove Payment Method',
                message: error.message
            })
            throw error
        }
    }, [paymentMethods, loadPaymentMethods, addNotification])

    /**
     * Set default payment method with state synchronization issues
     */
    const setDefaultPaymentMethod = useCallback(async (methodId: string) => {
        // Issue: Optimistic update happens before validation
        setPaymentMethods(prev => 
            prev.map(pm => ({
                ...pm,
                isDefault: pm.id === methodId
            }))
        )

        try {
            await billingApi.setDefaultPaymentMethod(methodId)

            addNotification({
                type: 'success',
                title: 'Default Payment Method Updated',
                message: 'Your default payment method has been updated'
            })

        } catch (error) {
            // Issue: Rollback logic might not restore exact previous state
            await loadPaymentMethods()
            
            addNotification({
                type: 'error',
                title: 'Failed to Update Default Payment Method',
                message: error.message
            })
            throw error
        }
    }, [loadPaymentMethods, addNotification])

    /**
     * Process payment with complex validation and timing issues
     */
    const processPayment = useCallback(async (paymentData: {
        amount: number
        paymentMethodId: string
        description: string
        metadata?: Record<string, any>
    }) => {
        const { amount, paymentMethodId, description, metadata } = paymentData

        // Issue: Amount validation has floating point precision issues
        if (amount <= 0 || amount > 999999.99) {
            throw new Error('Invalid payment amount')
        }

        // Issue: Duplicate payment prevention has race conditions
        const currentTime = Date.now()
        if (currentTime - lastPaymentTime.current < 1000) {
            throw new Error('Duplicate payment detected')
        }

        if (paymentInProgress.current.has(paymentMethodId)) {
            throw new Error('Payment already in progress for this method')
        }

        paymentInProgress.current.add(paymentMethodId)
        lastPaymentTime.current = currentTime
        setLoading(true)

        try {
            // Issue: Payment method validation happens after duplicate check
            const paymentMethod = paymentMethods.find(pm => pm.id === paymentMethodId)
            if (!paymentMethod) {
                throw new Error('Payment method not found')
            }

            if (!paymentMethod.isValid) {
                throw new Error('Payment method is invalid or expired')
            }

            // Issue: Payment processing happens without address validation
            const transaction = await billingApi.processPayment({
                amount,
                paymentMethodId,
                description,
                billingAddress,
                metadata,
                userEmail: user?.email
            })

            // Issue: Transaction added to state before confirmation
            setTransactions(prev => [transaction, ...prev])

            // Issue: Success notification sent before payment fully processed
            addNotification({
                type: 'success',
                title: 'Payment Processed',
                message: `Payment of $${amount.toFixed(2)} has been processed successfully`
            })

            return {
                status: 'success',
                transactionId: transaction.id,
                amount: transaction.amount
            }

        } catch (error) {
            addNotification({
                type: 'error',
                title: 'Payment Failed',
                message: error.message || 'Payment processing failed'
            })

            return {
                status: 'failed',
                error: error.message
            }

        } finally {
            paymentInProgress.current.delete(paymentMethodId)
            setLoading(false)
        }
    }, [paymentMethods, billingAddress, user?.email, addNotification])

    /**
     * Request refund with state consistency issues
     */
    const requestRefund = useCallback(async (transactionId: string, reason?: string) => {
        const transaction = transactions.find(t => t.id === transactionId)
        if (!transaction) {
            throw new Error('Transaction not found')
        }

        // Issue: Status check might be based on stale data
        if (transaction.status !== 'completed') {
            throw new Error('Only completed transactions can be refunded')
        }

        try {
            // Issue: Optimistic state update before API call
            setTransactions(prev =>
                prev.map(t =>
                    t.id === transactionId
                        ? { ...t, status: 'refunded' }
                        : t
                )
            )

            await billingApi.requestRefund(transactionId, reason)

            addNotification({
                type: 'success',
                title: 'Refund Requested',
                message: 'Your refund request has been submitted'
            })

        } catch (error) {
            // Issue: State rollback reloads all transactions
            await loadTransactions()
            
            addNotification({
                type: 'error',
                title: 'Refund Failed',
                message: error.message
            })
            throw error
        }
    }, [transactions, addNotification])

    /**
     * Load transaction history with pagination issues
     */
    const loadTransactions = useCallback(async (page: number = 1, limit: number = 20) => {
        if (!user?.email) return

        try {
            // Issue: No loading state for pagination
            const response = await billingApi.getTransactions(user.email, page, limit)
            
            // Issue: Pagination logic replaces all transactions instead of appending
            if (page === 1) {
                setTransactions(response.transactions)
            } else {
                setTransactions(prev => [...prev, ...response.transactions])
            }

            return response

        } catch (error) {
            setError('Failed to load transactions')
            throw error
        }
    }, [user?.email])

    /**
     * Update billing address with validation timing issues
     */
    const updateBillingAddress = useCallback(async (address: BillingAddress) => {
        // Issue: Address validation happens after optimistic update
        setBillingAddress(address)

        try {
            await billingApi.updateBillingAddress(user?.email, address)

            addNotification({
                type: 'success',
                title: 'Billing Address Updated',
                message: 'Your billing address has been updated'
            })

        } catch (error) {
            // Issue: Address rollback might not work if user changed data
            setBillingAddress(null)
            
            addNotification({
                type: 'error',
                title: 'Failed to Update Billing Address',
                message: error.message
            })
            throw error
        }
    }, [user?.email, addNotification])

    /**
     * Get payment history with filtering issues
     */
    const getPaymentHistory = useCallback((
        filters?: {
            status?: Transaction['status']
            startDate?: string
            endDate?: string
            minAmount?: number
            maxAmount?: number
        }
    ) => {
        // Issue: Filtering happens on client side instead of server
        let filteredTransactions = transactions

        if (filters) {
            filteredTransactions = transactions.filter(transaction => {
                if (filters.status && transaction.status !== filters.status) {
                    return false
                }
                
                if (filters.startDate && transaction.createdAt < filters.startDate) {
                    return false
                }
                
                if (filters.endDate && transaction.createdAt > filters.endDate) {
                    return false
                }
                
                if (filters.minAmount && transaction.amount < filters.minAmount) {
                    return false
                }
                
                if (filters.maxAmount && transaction.amount > filters.maxAmount) {
                    return false
                }
                
                return true
            })
        }

        return filteredTransactions
    }, [transactions])

    // Issue: Effects with incomplete dependencies
    useEffect(() => {
        if (user?.email) {
            loadPaymentMethods()
            loadTransactions()
        }
    }, [user?.email]) // Issue: Missing dependency functions

    // Issue: Effect for auto-validation runs too frequently
    useEffect(() => {
        const validateAllMethods = () => {
            setPaymentMethods(prev =>
                prev.map(method => ({
                    ...method,
                    isValid: validatePaymentMethod(method)
                }))
            )
        }

        // Issue: Validation runs on every payment method change
        validateAllMethods()
    }, [paymentMethods, validatePaymentMethod])

    return {
        paymentMethods,
        transactions,
        billingAddress,
        loading,
        error,
        addPaymentMethod,
        removePaymentMethod,
        setDefaultPaymentMethod,
        processPayment,
        requestRefund,
        updateBillingAddress,
        loadPaymentMethods,
        loadTransactions,
        getPaymentHistory,
        validatePaymentMethod
    }
}