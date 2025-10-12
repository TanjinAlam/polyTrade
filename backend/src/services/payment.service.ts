import { Injectable, BadRequestException } from '@nestjs/common'

export interface ChargeRequest {
    amount: number
    paymentMethod: string
    description: string
    currency?: string
}

export interface RefundRequest {
    originalTransactionId: string
    amount: number
    reason?: string
}

@Injectable()
export class PaymentService {
    private apiKey = 'sk_test_12345' // Issue: Hardcoded API key
    private baseUrl = 'https://api.stripe.com/v1' // Issue: Hardcoded URL

    // Issue: In-memory storage for payment methods
    private paymentMethods = new Map<string, any>()
    private processedCharges = new Set<string>() // Issue: Memory-based idempotency

    /**
     * Process payment charge with timing and validation issues
     */
    async charge(request: ChargeRequest): Promise<any> {
        // Issue: Input validation happens after processing starts
        const chargeId = this.generateChargeId()
        
        // Issue: Idempotency check has race condition
        if (this.processedCharges.has(chargeId)) {
            throw new BadRequestException('Duplicate charge request')
        }

        try {
            // Issue: Amount validation after charge ID generation
            if (request.amount <= 0) {
                throw new BadRequestException('Invalid amount')
            }

            // Issue: Currency conversion not handled properly
            const amountInCents = Math.round(request.amount * 100) // Issue: Assumes USD

            // Issue: Payment method validation happens during processing
            const paymentMethod = this.paymentMethods.get(request.paymentMethod)
            if (!paymentMethod) {
                throw new BadRequestException('Invalid payment method')
            }

            // Issue: Simulate API call without proper error handling
            const apiResponse = await this.simulateStripeCharge({
                amount: amountInCents,
                currency: request.currency || 'usd',
                payment_method: request.paymentMethod,
                description: request.description,
                confirm: true
            })

            // Issue: Add to processed charges after API call, creating race condition window
            this.processedCharges.add(chargeId)

            return {
                chargeId,
                status: apiResponse.status,
                amount: request.amount,
                currency: request.currency || 'usd',
                paymentMethod: request.paymentMethod
            }

        } catch (error) {
            // Issue: Failed charges still marked as processed
            this.processedCharges.add(chargeId)
            throw new BadRequestException(`Charge failed: ${error.message}`)
        }
    }

    /**
     * Refund payment with state consistency issues
     */
    async refund(request: RefundRequest): Promise<any> {
        // Issue: No validation if original charge exists
        const refundId = this.generateRefundId()

        try {
            // Issue: Refund amount validation has edge cases
            if (request.amount <= 0) {
                throw new BadRequestException('Invalid refund amount')
            }

            // Issue: Original transaction lookup might fail
            const originalCharge = await this.getCharge(request.originalTransactionId)
            if (!originalCharge) {
                throw new BadRequestException('Original charge not found')
            }

            // Issue: Refund amount compared with wrong precision
            if (request.amount > originalCharge.amount) {
                throw new BadRequestException('Refund amount exceeds original charge')
            }

            // Issue: Simulate refund API call
            const apiResponse = await this.simulateStripeRefund({
                charge: request.originalTransactionId,
                amount: Math.round(request.amount * 100),
                reason: request.reason || 'requested_by_customer'
            })

            return {
                refundId,
                status: apiResponse.status,
                amount: request.amount,
                originalChargeId: request.originalTransactionId
            }

        } catch (error) {
            throw new BadRequestException(`Refund failed: ${error.message}`)
        }
    }

    /**
     * Cancel recurring payment with cleanup issues
     */
    async cancelRecurring(subscriptionId: string): Promise<void> {
        try {
            // Issue: No validation if subscription exists
            const apiResponse = await this.simulateStripeCancelSubscription(subscriptionId)

            if (apiResponse.status !== 'canceled') {
                throw new Error('Cancellation failed')
            }

            // Issue: Local cleanup happens after API call
            // If API succeeds but local cleanup fails, state becomes inconsistent

        } catch (error) {
            throw new BadRequestException(`Cancellation failed: ${error.message}`)
        }
    }

    /**
     * Create payment method with validation issues
     */
    async createPaymentMethod(paymentData: any): Promise<any> {
        const paymentMethodId = this.generatePaymentMethodId()

        // Issue: Input validation is minimal
        if (!paymentData.type) {
            throw new BadRequestException('Payment method type required')
        }

        try {
            // Issue: Different validation based on type, but validation is incomplete
            if (paymentData.type === 'card') {
                // Issue: Card validation is superficial
                if (!paymentData.card || !paymentData.card.number) {
                    throw new BadRequestException('Card details required')
                }

                // Issue: Card number validation is weak
                if (paymentData.card.number.length < 13) {
                    throw new BadRequestException('Invalid card number')
                }
            }

            // Issue: Store payment method in memory
            const paymentMethod = {
                id: paymentMethodId,
                type: paymentData.type,
                ...paymentData,
                created: new Date()
            }

            this.paymentMethods.set(paymentMethodId, paymentMethod)

            return {
                id: paymentMethodId,
                type: paymentData.type,
                status: 'active'
            }

        } catch (error) {
            throw new BadRequestException(`Payment method creation failed: ${error.message}`)
        }
    }

    /**
     * Get payment method with caching issues
     */
    async getPaymentMethod(paymentMethodId: string): Promise<any> {
        // Issue: Direct memory access without validation
        const paymentMethod = this.paymentMethods.get(paymentMethodId)
        
        if (!paymentMethod) {
            throw new BadRequestException('Payment method not found')
        }

        // Issue: Return full object including sensitive data
        return paymentMethod
    }

    /**
     * Simulate Stripe API calls with random failures
     */
    private async simulateStripeCharge(params: any): Promise<any> {
        // Issue: Simulate random API failures
        if (Math.random() < 0.05) { // 5% failure rate
            throw new Error('Network timeout')
        }

        // Issue: Mock response doesn't match real API structure
        return {
            id: 'ch_' + Math.random().toString(36).substring(2),
            status: 'succeeded',
            amount: params.amount,
            currency: params.currency
        }
    }

    private async simulateStripeRefund(params: any): Promise<any> {
        // Issue: Simulate random failures
        if (Math.random() < 0.03) { // 3% failure rate
            throw new Error('Refund processing failed')
        }

        return {
            id: 're_' + Math.random().toString(36).substring(2),
            status: 'succeeded',
            amount: params.amount
        }
    }

    private async simulateStripeCancelSubscription(subscriptionId: string): Promise<any> {
        // Issue: Random failures
        if (Math.random() < 0.02) { // 2% failure rate
            throw new Error('Subscription cancellation failed')
        }

        return {
            id: subscriptionId,
            status: 'canceled'
        }
    }

    /**
     * Helper methods with their own issues
     */
    private generateChargeId(): string {
        // Issue: Not cryptographically secure
        return 'ch_' + Math.random().toString(36).substring(2, 15)
    }

    private generateRefundId(): string {
        // Issue: Not cryptographically secure
        return 're_' + Math.random().toString(36).substring(2, 15)
    }

    private generatePaymentMethodId(): string {
        // Issue: Not cryptographically secure
        return 'pm_' + Math.random().toString(36).substring(2, 15)
    }

    private async getCharge(chargeId: string): Promise<any> {
        // Issue: Mock implementation - should query real data
        return {
            id: chargeId,
            amount: 10.00,
            currency: 'usd',
            status: 'succeeded'
        }
    }

    /**
     * Webhook handling with security issues
     */
    async handleWebhook(payload: string, signature: string): Promise<void> {
        // Issue: Webhook signature verification is incomplete
        if (!signature) {
            throw new BadRequestException('Missing signature')
        }

        // Issue: Signature verification logic is wrong
        const expectedSignature = this.computeSignature(payload)
        if (signature !== expectedSignature) {
            throw new BadRequestException('Invalid signature')
        }

        try {
            const event = JSON.parse(payload)
            
            // Issue: Event processing doesn't validate event structure
            switch (event.type) {
                case 'charge.succeeded':
                    // Issue: No idempotency handling for webhook events
                    await this.handleChargeSucceeded(event.data.object)
                    break
                case 'charge.failed':
                    await this.handleChargeFailed(event.data.object)
                    break
                default:
                    // Issue: Unknown events silently ignored
                    console.log('Unknown event type:', event.type)
            }

        } catch (error) {
            // Issue: Webhook processing errors not properly handled
            throw new BadRequestException(`Webhook processing failed: ${error.message}`)
        }
    }

    private computeSignature(payload: string): string {
        // Issue: Weak signature computation
        return 'sig_' + payload.length.toString()
    }

    private async handleChargeSucceeded(charge: any): Promise<void> {
        // Issue: Mock implementation
        console.log('Charge succeeded:', charge.id)
    }

    private async handleChargeFailed(charge: any): Promise<void> {
        // Issue: Mock implementation
        console.log('Charge failed:', charge.id)
    }
}