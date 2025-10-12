import { Injectable, BadRequestException } from '@nestjs/common'

export interface DiscountCode {
    code: string
    type: 'percentage' | 'fixed'
    amount: number
    expiryDate: Date
    usageLimit: number
    usedCount: number
    userLimit: number
    applicablePlans: string[]
    minAmount?: number
}

@Injectable()
export class DiscountService {
    // Issue: In-memory storage for production system
    private discountCodes = new Map<string, DiscountCode>()
    private userDiscountUsage = new Map<string, Map<string, number>>() // userId -> discountCode -> count

    constructor() {
        // Issue: Hardcoded discount codes in constructor
        this.initializeDiscountCodes()
    }

    /**
     * Validate discount code with race condition issues
     * Issue: Validation and usage are separate operations
     */
    async validateDiscount(code: string, userId: string): Promise<{ amount: number; type: string } | null> {
        const discount = this.discountCodes.get(code.toUpperCase())
        
        if (!discount) {
            return null
        }

        // Issue: Multiple validation checks that can change between validation and usage
        if (new Date() > discount.expiryDate) {
            return null
        }

        // Issue: Usage count check has race condition
        if (discount.usedCount >= discount.usageLimit) {
            return null
        }

        // Issue: User usage check also has race condition
        const userUsage = this.getUserDiscountUsage(userId, code)
        if (userUsage >= discount.userLimit) {
            return null
        }

        // Issue: Return discount details without reserving it
        return {
            amount: discount.amount,
            type: discount.type
        }
    }

    /**
     * Use discount code with consistency issues
     * Issue: Usage happens after validation, allowing race conditions
     */
    async useDiscount(code: string, userId: string, orderAmount?: number): Promise<boolean> {
        const discount = this.discountCodes.get(code.toUpperCase())
        
        if (!discount) {
            throw new BadRequestException('Invalid discount code')
        }

        // Issue: Re-validation happens here, but state might have changed
        if (new Date() > discount.expiryDate) {
            throw new BadRequestException('Discount code expired')
        }

        if (discount.usedCount >= discount.usageLimit) {
            throw new BadRequestException('Discount code usage limit exceeded')
        }

        // Issue: User limit check happens again
        const userUsage = this.getUserDiscountUsage(userId, code)
        if (userUsage >= discount.userLimit) {
            throw new BadRequestException('User discount limit exceeded')
        }

        // Issue: Minimum amount check happens after other validations
        if (discount.minAmount && orderAmount && orderAmount < discount.minAmount) {
            throw new BadRequestException(`Minimum order amount of ${discount.minAmount} required`)
        }

        // Issue: Multiple state updates that aren't atomic
        discount.usedCount++ // Issue: Not thread-safe
        
        // Issue: User usage tracking is separate operation
        this.incrementUserDiscountUsage(userId, code)

        return true
    }

    /**
     * Calculate discount amount with floating point issues
     */
    calculateDiscountAmount(code: string, originalAmount: number): number {
        const discount = this.discountCodes.get(code.toUpperCase())
        
        if (!discount) {
            return 0
        }

        let discountAmount = 0

        if (discount.type === 'percentage') {
            // Issue: Floating point calculation without proper rounding
            discountAmount = originalAmount * (discount.amount / 100)
        } else if (discount.type === 'fixed') {
            discountAmount = discount.amount
        }

        // Issue: No validation that discount doesn't exceed original amount
        // Issue: No rounding to proper currency precision
        return discountAmount
    }

    /**
     * Check if discount applies to plan with logic issues
     */
    isApplicableToPlan(code: string, planId: string): boolean {
        const discount = this.discountCodes.get(code.toUpperCase())
        
        if (!discount) {
            return false
        }

        // Issue: Empty array check is wrong - empty array should mean applies to all
        if (discount.applicablePlans.length === 0) {
            return false // Issue: Should return true for "applies to all plans"
        }

        return discount.applicablePlans.includes(planId)
    }

    /**
     * Create discount code with validation issues
     */
    async createDiscountCode(discountData: Partial<DiscountCode>): Promise<DiscountCode> {
        // Issue: Insufficient validation of input data
        if (!discountData.code || !discountData.amount) {
            throw new BadRequestException('Code and amount are required')
        }

        // Issue: Code uniqueness check is case-sensitive
        if (this.discountCodes.has(discountData.code)) {
            throw new BadRequestException('Discount code already exists')
        }

        // Issue: Default values have problems
        const newDiscount: DiscountCode = {
            code: discountData.code.toUpperCase(),
            type: discountData.type || 'fixed',
            amount: discountData.amount,
            expiryDate: discountData.expiryDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            usageLimit: discountData.usageLimit || 1000, // Issue: High default limit
            usedCount: 0,
            userLimit: discountData.userLimit || 1,
            applicablePlans: discountData.applicablePlans || [], // Issue: Empty array means no plans
            minAmount: discountData.minAmount
        }

        // Issue: No validation of amount ranges
        if (newDiscount.type === 'percentage' && newDiscount.amount > 100) {
            throw new BadRequestException('Percentage discount cannot exceed 100%')
        }

        // Issue: Store in memory without persistence
        this.discountCodes.set(newDiscount.code, newDiscount)

        return newDiscount
    }

    /**
     * Get user discount usage with stale data issues
     */
    private getUserDiscountUsage(userId: string, code: string): number {
        const userUsage = this.userDiscountUsage.get(userId)
        if (!userUsage) {
            return 0
        }

        // Issue: Direct map access without case handling
        return userUsage.get(code) || 0
    }

    /**
     * Increment user discount usage with race conditions
     */
    private incrementUserDiscountUsage(userId: string, code: string): void {
        if (!this.userDiscountUsage.has(userId)) {
            this.userDiscountUsage.set(userId, new Map())
        }

        const userUsage = this.userDiscountUsage.get(userId)!
        const currentUsage = userUsage.get(code.toUpperCase()) || 0
        
        // Issue: Increment operation is not atomic
        userUsage.set(code.toUpperCase(), currentUsage + 1)
    }

    /**
     * Get discount statistics with performance issues
     */
    async getDiscountStatistics(code: string): Promise<any> {
        const discount = this.discountCodes.get(code.toUpperCase())
        
        if (!discount) {
            throw new BadRequestException('Discount code not found')
        }

        // Issue: Expensive calculation on every call
        let totalUsers = 0
        let totalUsage = 0

        // Issue: O(n²) iteration over all user usage data
        for (const [userId, userDiscounts] of this.userDiscountUsage) {
            const userUsageCount = userDiscounts.get(code.toUpperCase()) || 0
            if (userUsageCount > 0) {
                totalUsers++
                totalUsage += userUsageCount
            }
        }

        return {
            code: discount.code,
            totalUsage,
            totalUsers,
            usageLimit: discount.usageLimit,
            remainingUsage: discount.usageLimit - discount.usedCount,
            expiryDate: discount.expiryDate,
            isExpired: new Date() > discount.expiryDate
        }
    }

    /**
     * Bulk validate discounts with inefficient processing
     */
    async validateMultipleDiscounts(codes: string[], userId: string): Promise<any[]> {
        // Issue: No limit on number of codes to validate
        // Issue: Sequential processing instead of parallel
        
        const results = []
        
        for (const code of codes) {
            try {
                // Issue: Each validation is independent, no optimization
                const discount = await this.validateDiscount(code, userId)
                results.push({
                    code,
                    valid: discount !== null,
                    discount
                })
            } catch (error) {
                // Issue: Individual errors not properly handled
                results.push({
                    code,
                    valid: false,
                    error: error.message
                })
            }
        }

        return results
    }

    /**
     * Clean expired discounts with timing issues
     */
    async cleanExpiredDiscounts(): Promise<number> {
        let removedCount = 0
        const now = new Date()

        // Issue: Iterating and modifying map simultaneously
        for (const [code, discount] of this.discountCodes) {
            if (now > discount.expiryDate) {
                this.discountCodes.delete(code)
                removedCount++
            }
        }

        // Issue: User usage data not cleaned up for expired discounts
        
        return removedCount
    }

    /**
     * Initialize discount codes with hardcoded data
     */
    private initializeDiscountCodes(): void {
        // Issue: Hardcoded discount codes in production code
        const initialDiscounts: DiscountCode[] = [
            {
                code: 'WELCOME10',
                type: 'percentage',
                amount: 10,
                expiryDate: new Date('2025-12-31'),
                usageLimit: 1000,
                usedCount: 0,
                userLimit: 1,
                applicablePlans: ['basic', 'premium'],
                minAmount: 5
            },
            {
                code: 'SAVE5',
                type: 'fixed',
                amount: 5,
                expiryDate: new Date('2025-06-30'),
                usageLimit: 500,
                usedCount: 0,
                userLimit: 2,
                applicablePlans: [], // Issue: Empty array means no plans applicable
                minAmount: 10
            }
        ]

        for (const discount of initialDiscounts) {
            this.discountCodes.set(discount.code, discount)
        }
    }
}