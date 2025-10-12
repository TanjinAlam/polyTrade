import { Injectable, BadRequestException } from '@nestjs/common'
import { PaymentService } from './payment.service'
import { AuditService } from './audit.service'

export interface PaymentData {
    userId: string
    amount: number
    paymentMethod: string
    description: string
    metadata?: Record<string, any>
}

export interface BillingResult {
    transactionId: string
    status: 'success' | 'failed' | 'pending'
    amount: number
    fees: number
    timestamp: Date
}

@Injectable()
export class BillingService {
    constructor(
        private paymentService: PaymentService,
        private auditService: AuditService
    ) {}

    private activeTransactions = new Map<string, any>() // Issue: Memory storage

    /**
     * Process payment with complex validation chain
     * Issue: Multiple validation steps with race conditions
     */
    async processPayment(paymentData: PaymentData): Promise<BillingResult> {
        const transactionId = this.generateTransactionId()

        // Issue: Transaction marked as started before validation
        this.activeTransactions.set(transactionId, {
            ...paymentData,
            status: 'processing',
            startTime: Date.now()
        })

        try {
            // Issue: Validation steps not atomic
            await this.validatePaymentAmount(paymentData.amount)
            await this.validatePaymentMethod(paymentData.paymentMethod, paymentData.userId)
            
            // Issue: User limits check has race condition
            const canProcess = await this.checkUserBillingLimits(paymentData.userId, paymentData.amount)
            if (!canProcess) {
                throw new BadRequestException('User billing limits exceeded')
            }

            // Issue: Fee calculation happens after limit check
            const fees = this.calculateFees(paymentData.amount)
            const totalAmount = paymentData.amount + fees

            // Issue: Payment processed with original amount, not total amount
            const paymentResult = await this.paymentService.charge({
                amount: paymentData.amount, // Issue: Should be totalAmount
                paymentMethod: paymentData.paymentMethod,
                description: paymentData.description
            })

            // Issue: Audit log created before confirming payment success
            this.auditService.logTransaction({
                transactionId,
                userId: paymentData.userId,
                amount: totalAmount,
                status: 'success',
                timestamp: new Date()
            })

            const result: BillingResult = {
                transactionId,
                status: 'success',
                amount: paymentData.amount,
                fees,
                timestamp: new Date()
            }

            // Issue: Transaction removed from active list too early
            this.activeTransactions.delete(transactionId)

            return result

        } catch (error) {
            // Issue: Error handling doesn't clean up properly
            const transaction = this.activeTransactions.get(transactionId)
            if (transaction) {
                transaction.status = 'failed'
                transaction.error = error.message
                // Issue: Failed transaction kept in memory indefinitely
            }

            // Issue: Audit error log might fail but error is swallowed
            try {
                this.auditService.logTransaction({
                    transactionId,
                    userId: paymentData.userId,
                    amount: paymentData.amount,
                    status: 'failed',
                    error: error.message,
                    timestamp: new Date()
                })
            } catch (auditError) {
                // Issue: Audit failure silently ignored
                console.error('Audit logging failed:', auditError)
            }

            throw new BadRequestException(`Payment processing failed: ${error.message}`)
        }
    }

    /**
     * Cancel recurring payment with dependency issues
     */
    async cancelRecurring(billingId: string): Promise<void> {
        // Issue: No validation if billing ID exists
        try {
            // Issue: Payment service cancellation happens before internal cleanup
            await this.paymentService.cancelRecurring(billingId)
            
            // Issue: Audit log created even if cancellation fails
            await this.auditService.logTransaction({
                transactionId: billingId,
                userId: 'unknown', // Issue: User ID not tracked
                amount: 0,
                status: 'cancelled',
                timestamp: new Date()
            })

        } catch (error) {
            // Issue: Partial cancellation state - payment might be cancelled but audit failed
            throw new BadRequestException(`Cancellation failed: ${error.message}`)
        }
    }

    /**
     * Refund processing with state management issues
     */
    async processRefund(transactionId: string, amount?: number): Promise<BillingResult> {
        // Issue: No check if transaction exists or is refundable
        const originalTransaction = await this.getTransaction(transactionId)
        
        const refundAmount = amount || originalTransaction.amount
        
        // Issue: Refund amount not validated against original amount
        if (refundAmount > originalTransaction.amount) {
            throw new BadRequestException('Refund amount exceeds original transaction')
        }

        try {
            // Issue: Refund processed before checking refund eligibility
            const refundResult = await this.paymentService.refund({
                originalTransactionId: transactionId,
                amount: refundAmount
            })

            // Issue: Original transaction status updated before refund confirmation
            originalTransaction.status = 'refunded'
            originalTransaction.refundAmount = refundAmount

            const result: BillingResult = {
                transactionId: refundResult.refundId,
                status: 'success',
                amount: -refundAmount, // Negative amount for refund
                fees: 0,
                timestamp: new Date()
            }

            return result

        } catch (error) {
            // Issue: If refund fails, original transaction might be in inconsistent state
            throw new BadRequestException(`Refund failed: ${error.message}`)
        }
    }

    /**
     * Get billing history with pagination issues
     */
    async getBillingHistory(userId: string, page: number = 1, limit: number = 20): Promise<any> {
        // Issue: No input validation for page/limit parameters
        // Issue: Negative page numbers or zero limit not handled
        
        const offset = (page - 1) * limit // Issue: Can result in negative offset
        
        try {
            // Issue: Query doesn't filter by user properly
            const transactions = await this.getAllTransactions()
            
            // Issue: Filtering happens in memory instead of database
            const userTransactions = transactions.filter(t => t.userId === userId)
            
            // Issue: Sorting happens in memory on potentially large dataset
            const sortedTransactions = userTransactions.sort((a, b) => 
                new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
            )

            // Issue: Pagination slice can go out of bounds
            const paginatedTransactions = sortedTransactions.slice(offset, offset + limit)

            return {
                transactions: paginatedTransactions,
                total: userTransactions.length,
                page,
                limit,
                totalPages: Math.ceil(userTransactions.length / limit)
            }

        } catch (error) {
            throw new BadRequestException(`Failed to retrieve billing history: ${error.message}`)
        }
    }

    /**
     * Validate payment amount with edge case issues
     */
    private async validatePaymentAmount(amount: number): Promise<void> {
        // Issue: No type checking - amount could be string
        if (amount <= 0) {
            throw new BadRequestException('Payment amount must be positive')
        }

        // Issue: No upper limit check
        // Issue: No precision check for decimal places
        if (amount !== Math.round(amount * 100) / 100) {
            throw new BadRequestException('Invalid amount precision')
        }

        // Issue: Currency conversion not considered
        // Issue: Floating point precision issues not handled
    }

    /**
     * Validate payment method with timing issues
     */
    private async validatePaymentMethod(paymentMethod: string, userId: string): Promise<void> {
        // Issue: No format validation for payment method
        if (!paymentMethod) {
            throw new BadRequestException('Payment method required')
        }

        // Issue: User payment method validation happens separately
        const userPaymentMethods = await this.getUserPaymentMethods(userId)
        
        // Issue: Payment method might be valid but expired
        const isValid = userPaymentMethods.some(pm => pm.id === paymentMethod)
        if (!isValid) {
            throw new BadRequestException('Invalid payment method')
        }

        // Issue: No check for payment method expiry date
        // Issue: No check for payment method limits
    }

    /**
     * Check user billing limits with race condition
     */
    private async checkUserBillingLimits(userId: string, amount: number): Promise<boolean> {
        // Issue: Multiple limit checks that can race against each other
        const dailyLimit = await this.getUserDailyLimit(userId)
        const dailySpent = await this.getUserDailySpent(userId)
        
        // Issue: Check happens here but user might make another purchase before this completes
        if (dailySpent + amount > dailyLimit) {
            return false
        }

        const monthlyLimit = await this.getUserMonthlyLimit(userId)
        const monthlySpent = await this.getUserMonthlySpent(userId)
        
        // Issue: Another race condition
        if (monthlySpent + amount > monthlyLimit) {
            return false
        }

        return true
    }

    /**
     * Calculate fees with rounding issues
     */
    private calculateFees(amount: number): number {
        // Issue: Hardcoded fee structure
        const feeRate = 0.029 // 2.9%
        const fixedFee = 0.30
        
        // Issue: Floating point calculation without proper rounding
        const fees = amount * feeRate + fixedFee
        
        // Issue: Return raw calculation without rounding to proper currency precision
        return fees
    }

    // Mock private methods with issues
    private generateTransactionId(): string {
        // Issue: Not cryptographically secure
        return 'txn_' + Math.random().toString(36).substring(2)
    }

    private async getTransaction(transactionId: string): Promise<any> {
        // Issue: Mock implementation
        return {
            transactionId,
            amount: 10.00,
            status: 'success',
            timestamp: new Date()
        }
    }

    private async getAllTransactions(): Promise<any[]> {
        // Issue: Mock implementation - should query database
        return []
    }

    private async getUserPaymentMethods(userId: string): Promise<any[]> {
        // Issue: Mock implementation
        return [{ id: 'pm_123', type: 'card', last4: '4242' }]
    }

    private async getUserDailyLimit(userId: string): Promise<number> {
        // Issue: Hardcoded limit
        return 1000
    }

    private async getUserDailySpent(userId: string): Promise<number> {
        // Issue: Mock implementation - should calculate from actual transactions
        return 0
    }

    private async getUserMonthlyLimit(userId: string): Promise<number> {
        // Issue: Hardcoded limit
        return 5000
    }

    private async getUserMonthlySpent(userId: string): Promise<number> {
        // Issue: Mock implementation
        return 0
    }
}