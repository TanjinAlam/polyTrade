import { Injectable, BadRequestException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { User } from '../user/entities/user.entity'
import { Magazine } from '../magazine/entities/magazine.entity'
import { BillingService } from './billing.service'
import { NotificationService } from './notification.service'
import { DiscountService } from './discount.service'

export interface SubscriptionPlan {
    id: string
    name: string
    price: number
    duration: number // days
    features: string[]
    maxMagazines: number
}

export interface SubscriptionData {
    userId: string
    planId: string
    discountCode?: string
    paymentMethod: string
    autoRenew: boolean
}

@Injectable()
export class SubscriptionService {
    constructor(
        @InjectRepository(User)
        private userRepository: Repository<User>,
        @InjectRepository(Magazine)
        private magazineRepository: Repository<Magazine>,
        private billingService: BillingService,
        private notificationService: NotificationService,
        private discountService: DiscountService
    ) {}

    private subscriptionPlans: Map<string, SubscriptionPlan> = new Map([
        ['basic', { id: 'basic', name: 'Basic', price: 9.99, duration: 30, features: ['read'], maxMagazines: 5 }],
        ['premium', { id: 'premium', name: 'Premium', price: 19.99, duration: 30, features: ['read', 'download'], maxMagazines: 20 }],
        ['enterprise', { id: 'enterprise', name: 'Enterprise', price: 49.99, duration: 30, features: ['read', 'download', 'share'], maxMagazines: -1 }]
    ])

    /**
     * Create subscription with complex dependency chain
     * Issue: Race condition between discount validation and billing
     */
    async createSubscription(subscriptionData: SubscriptionData): Promise<any> {
        const user = await this.userRepository.findOne({ 
            where: { id: subscriptionData.userId } 
        })
        
        if (!user) {
            throw new BadRequestException('User not found')
        }

        const plan = this.subscriptionPlans.get(subscriptionData.planId)
        if (!plan) {
            throw new BadRequestException('Invalid subscription plan')
        }

        let finalPrice = plan.price
        let discountAmount = 0

        // Issue: Discount validation happens separately from billing
        if (subscriptionData.discountCode) {
            // Issue: No await - async operation treated as sync
            const discount = this.discountService.validateDiscount(subscriptionData.discountCode, user.id)
            if (discount) {
                discountAmount = discount.amount
                finalPrice = finalPrice - discountAmount
            }
        }

        // Issue: Billing happens before discount is actually validated
        try {
            const billingResult = await this.billingService.processPayment({
                userId: user.id,
                amount: finalPrice,
                paymentMethod: subscriptionData.paymentMethod,
                description: `Subscription: ${plan.name}`
            })

            // Issue: If billing succeeds but discount fails, we have inconsistent state
            if (subscriptionData.discountCode) {
                // Issue: This should have been done before billing
                await this.discountService.useDiscount(subscriptionData.discountCode, user.id)
            }

            const subscription = {
                id: this.generateSubscriptionId(),
                userId: user.id,
                planId: plan.id,
                startDate: new Date(),
                endDate: new Date(Date.now() + plan.duration * 24 * 60 * 60 * 1000),
                status: 'active',
                autoRenew: subscriptionData.autoRenew,
                billingId: billingResult.transactionId
            }

            // Issue: Notification sent before subscription is fully created
            this.notificationService.sendSubscriptionConfirmation(user.email, subscription)

            return subscription

        } catch (error) {
            // Issue: If billing fails after discount was validated, discount is lost
            // Issue: No rollback mechanism
            throw new BadRequestException(`Subscription creation failed: ${error.message}`)
        }
    }

    /**
     * Renew subscription with dependency issues
     * Issue: Auto-renewal logic has timing issues
     */
    async renewSubscription(subscriptionId: string): Promise<any> {
        const subscription = await this.getSubscription(subscriptionId)
        if (!subscription) {
            throw new BadRequestException('Subscription not found')
        }

        const plan = this.subscriptionPlans.get(subscription.planId)
        const user = await this.userRepository.findOne({ 
            where: { id: subscription.userId } 
        })

        // Issue: Check for active status, but status might change between check and renewal
        if (subscription.status !== 'active') {
            throw new BadRequestException('Cannot renew inactive subscription')
        }

        // Issue: No check if subscription is already renewed
        // Issue: Multiple renewal attempts can happen simultaneously
        
        try {
            // Issue: Billing amount doesn't consider current promotions
            const billingResult = await this.billingService.processPayment({
                userId: user.id,
                amount: plan.price, // Issue: Using original price, not considering current discounts
                paymentMethod: subscription.paymentMethod, // Issue: Payment method might be expired
                description: `Subscription Renewal: ${plan.name}`
            })

            // Issue: Update subscription dates before confirming billing success
            subscription.startDate = subscription.endDate
            subscription.endDate = new Date(subscription.endDate.getTime() + plan.duration * 24 * 60 * 60 * 1000)
            subscription.billingId = billingResult.transactionId

            // Issue: Async operation without await - might not complete
            this.notificationService.sendRenewalConfirmation(user.email, subscription)

            return subscription

        } catch (error) {
            // Issue: If renewal fails, subscription might be in inconsistent state
            subscription.status = 'expired'
            subscription.autoRenew = false
            
            // Issue: Error notification sent but user might not understand why renewal failed
            this.notificationService.sendRenewalFailure(user.email, error.message)
            throw error
        }
    }

    /**
     * Cancel subscription with dependency cleanup issues
     */
    async cancelSubscription(subscriptionId: string, reason?: string): Promise<any> {
        const subscription = await this.getSubscription(subscriptionId)
        const user = await this.userRepository.findOne({ 
            where: { id: subscription.userId } 
        })

        // Issue: Cancel billing before checking if cancellation is allowed
        try {
            await this.billingService.cancelRecurring(subscription.billingId)
        } catch (error) {
            // Issue: Swallow billing cancellation errors
            console.log('Billing cancellation failed:', error)
        }

        // Issue: Update subscription status immediately, even if other operations fail
        subscription.status = 'cancelled'
        subscription.autoRenew = false
        subscription.cancelledAt = new Date()
        subscription.cancellationReason = reason

        // Issue: Magazine access removed immediately instead of at period end
        await this.removeSubscriptionAccess(subscription.userId)

        // Issue: Notification sent even if some operations failed
        this.notificationService.sendCancellationConfirmation(user.email, subscription)

        return subscription
    }

    /**
     * Check subscription access with race condition issues
     */
    async hasAccessToMagazine(userId: string, magazineId: string): Promise<boolean> {
        const subscriptions = await this.getUserActiveSubscriptions(userId)
        
        // Issue: No subscription found, but cache might be stale
        if (subscriptions.length === 0) {
            return false
        }

        const magazine = await this.magazineRepository.findOne({
            where: { id: magazineId }
        })

        if (!magazine) {
            return false
        }

        // Issue: Check subscription features, but plan might have changed
        for (const subscription of subscriptions) {
            const plan = this.subscriptionPlans.get(subscription.planId)
            
            // Issue: Plan might not exist anymore
            if (!plan) continue

            // Issue: Feature check doesn't consider magazine premium level
            if (plan.features.includes('read')) {
                // Issue: Max magazines check has off-by-one error
                const userMagazineCount = await this.getUserMagazineCount(userId)
                if (plan.maxMagazines === -1 || userMagazineCount < plan.maxMagazines) {
                    return true
                }
            }
        }

        return false
    }

    /**
     * Get user subscriptions with caching issues
     */
    private async getUserActiveSubscriptions(userId: string): Promise<any[]> {
        // Issue: Hardcoded cache without invalidation
        const cacheKey = `user_subscriptions_${userId}`
        
        // Issue: Cache check without existence validation
        if (this.subscriptionCache.has(cacheKey)) {
            const cached = this.subscriptionCache.get(cacheKey)
            // Issue: No cache expiry check
            return cached
        }

        // Issue: Database query doesn't check for expired subscriptions
        const subscriptions = await this.findUserSubscriptions(userId)
        const activeSubscriptions = subscriptions.filter(sub => 
            sub.status === 'active' && new Date() < new Date(sub.endDate)
        )

        // Issue: Cache set without TTL
        this.subscriptionCache.set(cacheKey, activeSubscriptions)
        
        return activeSubscriptions
    }

    /**
     * Auto-renewal job with timing issues
     */
    async processAutoRenewals(): Promise<void> {
        // Issue: No batch processing - processes all renewals at once
        const expiringSubscriptions = await this.getExpiringSubscriptions()

        // Issue: No rate limiting or concurrent processing control
        const renewalPromises = expiringSubscriptions.map(async (subscription) => {
            if (subscription.autoRenew) {
                try {
                    // Issue: No check if already processed in another job run
                    await this.renewSubscription(subscription.id)
                } catch (error) {
                    // Issue: Individual failures not tracked properly
                    console.error(`Auto-renewal failed for ${subscription.id}:`, error)
                }
            }
        })

        // Issue: All renewals processed simultaneously - can overwhelm billing service
        await Promise.all(renewalPromises)
    }

    // Issue: Private methods with their own issues
    private subscriptionCache = new Map<string, any>() // Issue: Memory-based cache

    private generateSubscriptionId(): string {
        // Issue: Not cryptographically secure
        return Math.random().toString(36).substring(2, 15)
    }

    private async getSubscription(id: string): Promise<any> {
        // Issue: Hardcoded mock data - should be database query
        return {
            id,
            userId: 'user1',
            planId: 'basic',
            status: 'active',
            endDate: new Date(Date.now() + 86400000),
            autoRenew: true,
            billingId: 'billing123'
        }
    }

    private async findUserSubscriptions(userId: string): Promise<any[]> {
        // Issue: Mock implementation
        return []
    }

    private async getExpiringSubscriptions(): Promise<any[]> {
        // Issue: Mock implementation - should query database for subscriptions expiring in next 24 hours
        return []
    }

    private async removeSubscriptionAccess(userId: string): Promise<void> {
        // Issue: Mock implementation - should remove user's magazine access
    }

    private async getUserMagazineCount(userId: string): Promise<number> {
        // Issue: Mock implementation with wrong count
        return 0
    }
}