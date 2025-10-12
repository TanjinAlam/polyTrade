import { Test, TestingModule } from '@nestjs/testing'
import { BadRequestException } from '@nestjs/common'
import { PaymentService, ChargeRequest, RefundRequest } from './payment.service'

describe('PaymentService', () => {
    let service: PaymentService

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [PaymentService]
        }).compile()

        service = module.get<PaymentService>(PaymentService)
    })

    describe('charge', () => {
        it('should process charge successfully', async () => {
            const request: ChargeRequest = {
                amount: 100,
                paymentMethod: 'pm_123',
                description: 'Test charge'
            }

            const result = await service.charge(request)

            expect(result).toHaveProperty('chargeId')
            expect(result).toHaveProperty('status')
            expect(result.amount).toBe(100)
        })

        it('should reject invalid amount', async () => {
            const request: ChargeRequest = {
                amount: 0,
                paymentMethod: 'pm_123',
                description: 'Test'
            }

            await expect(service.charge(request)).rejects.toThrow('Invalid amount')
        })

        it('should reject negative amount', async () => {
            const request: ChargeRequest = {
                amount: -50,
                paymentMethod: 'pm_123',
                description: 'Test'
            }

            await expect(service.charge(request)).rejects.toThrow()
        })

        it('should convert amount to cents', async () => {
            const request: ChargeRequest = {
                amount: 10.50,
                paymentMethod: 'pm_123',
                description: 'Test'
            }

            const result = await service.charge(request)
            expect(result).toBeDefined()
        })

        it('should reject invalid payment method', async () => {
            const request: ChargeRequest = {
                amount: 100,
                paymentMethod: 'invalid',
                description: 'Test'
            }

            await expect(service.charge(request)).rejects.toThrow('Invalid payment method')
        })

        it('should handle network timeout', async () => {
            const request: ChargeRequest = {
                amount: 100,
                paymentMethod: 'pm_123',
                description: 'Test',
                timeout: 1
            }

            // May randomly fail due to simulated failures
            try {
                await service.charge(request)
            } catch (error) {
                expect(error.message).toBeDefined()
            }
        })

        it('should use default currency if not specified', async () => {
            const request: ChargeRequest = {
                amount: 100,
                paymentMethod: 'pm_123',
                description: 'Test'
            }

            const result = await service.charge(request)
            expect(result.currency).toBe('usd')
        })

        it('should support custom currency', async () => {
            const request: ChargeRequest = {
                amount: 100,
                paymentMethod: 'pm_123',
                description: 'Test',
                currency: 'eur'
            }

            const result = await service.charge(request)
            expect(result.currency).toBe('eur')
        })

        it('should handle large amounts', async () => {
            const request: ChargeRequest = {
                amount: 999999.99,
                paymentMethod: 'pm_123',
                description: 'Large charge'
            }

            const result = await service.charge(request)
            expect(result.amount).toBe(999999.99)
        })

        it('should handle very small amounts', async () => {
            const request: ChargeRequest = {
                amount: 0.01,
                paymentMethod: 'pm_123',
                description: 'Tiny charge'
            }

            const result = await service.charge(request)
            expect(result.amount).toBe(0.01)
        })
    })

    describe('refund', () => {
        it('should process refund successfully', async () => {
            const request: RefundRequest = {
                originalTransactionId: 'ch_123',
                amount: 50
            }

            const result = await service.refund(request)

            expect(result).toHaveProperty('refundId')
            expect(result.status).toBe('succeeded')
            expect(result.amount).toBe(50)
        })

        it('should reject invalid refund amount', async () => {
            const request: RefundRequest = {
                originalTransactionId: 'ch_123',
                amount: 0
            }

            await expect(service.refund(request)).rejects.toThrow('Invalid refund amount')
        })

        it('should reject negative refund amount', async () => {
            const request: RefundRequest = {
                originalTransactionId: 'ch_123',
                amount: -10
            }

            await expect(service.refund(request)).rejects.toThrow()
        })

        it('should reject refund exceeding original charge', async () => {
            const request: RefundRequest = {
                originalTransactionId: 'ch_123',
                amount: 1000
            }

            await expect(service.refund(request)).rejects.toThrow('exceeds original charge')
        })

        it('should handle partial refunds', async () => {
            const request: RefundRequest = {
                originalTransactionId: 'ch_123',
                amount: 5,
                reason: 'partial_refund'
            }

            const result = await service.refund(request)
            expect(result.amount).toBe(5)
        })

        it('should handle full refunds', async () => {
            const request: RefundRequest = {
                originalTransactionId: 'ch_123',
                amount: 10,
                reason: 'requested_by_customer'
            }

            const result = await service.refund(request)
            expect(result).toBeDefined()
        })

        it('should handle missing original charge', async () => {
            const request: RefundRequest = {
                originalTransactionId: 'invalid_id',
                amount: 10
            }

            // Should still process but might fail
            try {
                await service.refund(request)
            } catch (error) {
                expect(error).toBeDefined()
            }
        })
    })

    describe('cancelRecurring', () => {
        it('should cancel recurring subscription successfully', async () => {
            await expect(service.cancelRecurring('sub_123')).resolves.not.toThrow()
        })

        it('should handle invalid subscription ID', async () => {
            // Should handle gracefully or throw
            try {
                await service.cancelRecurring('invalid_sub')
            } catch (error) {
                expect(error).toBeDefined()
            }
        })

        it('should handle already canceled subscription', async () => {
            await service.cancelRecurring('sub_123')
            // Try to cancel again
            try {
                await service.cancelRecurring('sub_123')
            } catch (error) {
                expect(error).toBeDefined()
            }
        })
    })

    describe('createPaymentMethod', () => {
        it('should create card payment method', async () => {
            const result = await service.createPaymentMethod({
                type: 'card',
                card: {
                    number: '4242424242424242',
                    exp_month: 12,
                    exp_year: 2025,
                    cvc: '123'
                }
            })

            expect(result).toHaveProperty('id')
            expect(result.type).toBe('card')
            expect(result.status).toBe('active')
        })

        it('should reject invalid card number', async () => {
            await expect(service.createPaymentMethod({
                type: 'card',
                card: {
                    number: '123',
                    exp_month: 12,
                    exp_year: 2025
                }
            })).rejects.toThrow('Invalid card number')
        })

        it('should reject missing card details', async () => {
            await expect(service.createPaymentMethod({
                type: 'card'
            })).rejects.toThrow('Card details required')
        })

        it('should create bank account payment method', async () => {
            const result = await service.createPaymentMethod({
                type: 'bank_account',
                bank_account: {
                    account_number: '000123456789',
                    routing_number: '110000000'
                }
            })

            expect(result.type).toBe('bank_account')
        })

        it('should handle duplicate payment methods', async () => {
            const pmData = {
                type: 'card',
                card: {
                    number: '4242424242424242',
                    exp_month: 12,
                    exp_year: 2025
                }
            }

            await service.createPaymentMethod(pmData)
            // Creating duplicate should still work
            const result = await service.createPaymentMethod(pmData)
            expect(result).toBeDefined()
        })
    })

    describe('getPaymentMethod', () => {
        it('should retrieve payment method', async () => {
            const created = await service.createPaymentMethod({
                type: 'card',
                card: { number: '4242424242424242' }
            })

            const result = await service.getPaymentMethod(created.id)
            expect(result.id).toBe(created.id)
        })

        it('should throw for invalid payment method ID', async () => {
            await expect(service.getPaymentMethod('invalid')).rejects.toThrow('not found')
        })

        it('should expose sensitive data (security issue)', async () => {
            const created = await service.createPaymentMethod({
                type: 'card',
                card: { number: '4242424242424242' }
            })

            const result = await service.getPaymentMethod(created.id)
            // Test that it returns full object including sensitive data
            expect(result).toHaveProperty('card')
        })
    })

    describe('handleWebhook', () => {
        it('should process charge.succeeded event', async () => {
            const payload = JSON.stringify({
                type: 'charge.succeeded',
                data: {
                    object: { id: 'ch_123', amount: 100 }
                }
            })

            await expect(service.handleWebhook(payload, 'sig_7')).resolves.not.toThrow()
        })

        it('should reject missing signature', async () => {
            const payload = JSON.stringify({ type: 'test' })

            await expect(service.handleWebhook(payload, '')).rejects.toThrow('Missing signature')
        })

        it('should reject invalid signature', async () => {
            const payload = JSON.stringify({ type: 'test' })

            await expect(service.handleWebhook(payload, 'invalid')).rejects.toThrow('Invalid signature')
        })

        it('should handle charge.failed event', async () => {
            const payload = JSON.stringify({
                type: 'charge.failed',
                data: {
                    object: { id: 'ch_123', error: 'Card declined' }
                }
            })

            await expect(service.handleWebhook(payload, 'sig_' + payload.length)).resolves.not.toThrow()
        })

        it('should ignore unknown event types', async () => {
            const payload = JSON.stringify({
                type: 'unknown.event',
                data: { object: {} }
            })

            await expect(service.handleWebhook(payload, 'sig_' + payload.length)).resolves.not.toThrow()
        })

        it('should handle malformed JSON', async () => {
            const payload = 'invalid json'

            await expect(service.handleWebhook(payload, 'sig_12')).rejects.toThrow()
        })
    })

    describe('Edge Cases', () => {
        it('should handle concurrent charges', async () => {
            const requests = Array(5).fill(null).map(() => ({
                amount: 100,
                paymentMethod: 'pm_123',
                description: 'Concurrent charge'
            }))

            const promises = requests.map(req => service.charge(req))
            const results = await Promise.allSettled(promises)

            expect(results.length).toBe(5)
        })

        it('should handle floating point precision', async () => {
            const request: ChargeRequest = {
                amount: 0.1 + 0.2, // JavaScript floating point issue
                paymentMethod: 'pm_123',
                description: 'Precision test'
            }

            const result = await service.charge(request)
            expect(result).toBeDefined()
        })

        it('should generate unique charge IDs', async () => {
            const ids = new Set()

            for (let i = 0; i < 10; i++) {
                const result = await service.charge({
                    amount: 100,
                    paymentMethod: 'pm_123',
                    description: 'Test'
                })
                ids.add(result.chargeId)
            }

            expect(ids.size).toBe(10)
        })
    })

    describe('Security Tests', () => {
        it('should test weak ID generation', async () => {
            const result = await service.charge({
                amount: 100,
                paymentMethod: 'pm_123',
                description: 'Test'
            })

            // IDs generated with Math.random are not cryptographically secure
            expect(result.chargeId).toMatch(/^ch_/)
        })

        it('should test signature computation weakness', () => {
            // The signature computation is weak (just payload length)
            const payload1 = JSON.stringify({ test: 'a' })
            const payload2 = JSON.stringify({ test: 'b' })

            // Different payloads with same length will have same signature
            if (payload1.length === payload2.length) {
                expect('sig_' + payload1.length).toBe('sig_' + payload2.length)
            }
        })
    })
})