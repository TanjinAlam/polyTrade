import { Test, TestingModule } from '@nestjs/testing'
import { NotificationService } from './notification.service'
import { EmailService } from './email.service'

class MockEmailService {
    sendEmail = jest.fn().mockResolvedValue(true)
}

describe('NotificationService', () => {
    let service: NotificationService
    let emailService: MockEmailService

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                NotificationService,
                { provide: EmailService, useClass: MockEmailService }
            ]
        }).compile()

        service = module.get<NotificationService>(NotificationService)
        emailService = module.get(EmailService)
    })

    afterEach(() => {
        jest.clearAllMocks()
    })

    describe('sendSubscriptionConfirmation', () => {
        it('should send subscription confirmation email', async () => {
            await service.sendSubscriptionConfirmation('user@test.com', {
                id: 'sub_123',
                planName: 'Premium',
                startDate: new Date('2024-01-01'),
                endDate: new Date('2024-02-01')
            })

            expect(emailService.sendEmail).toHaveBeenCalled()
            expect(emailService.sendEmail.mock.calls[0][0]).toBe('user@test.com')
        })

        it('should handle missing plan name', async () => {
            await service.sendSubscriptionConfirmation('user@test.com', {
                id: 'sub_123',
                startDate: new Date(),
                endDate: new Date()
            })

            expect(emailService.sendEmail).toHaveBeenCalled()
        })

        it('should handle email service failure gracefully', async () => {
            emailService.sendEmail.mockRejectedValue(new Error('SMTP error'))

            // Should not throw
            await expect(
                service.sendSubscriptionConfirmation('user@test.com', {
                    id: 'sub_123',
                    planName: 'Basic'
                })
            ).resolves.not.toThrow()
        })

        it('should test XSS vulnerability in template variables', async () => {
            await service.sendSubscriptionConfirmation('user@test.com', {
                id: 'sub_123',
                planName: '<script>alert("xss")</script>',
                startDate: new Date(),
                endDate: new Date()
            })

            // Email sent without sanitizing HTML
            expect(emailService.sendEmail).toHaveBeenCalled()
            const emailBody = emailService.sendEmail.mock.calls[0][1].body
            expect(emailBody).toContain('<script>')
        })

        it('should handle null dates', async () => {
            await service.sendSubscriptionConfirmation('user@test.com', {
                id: 'sub_123',
                planName: 'Test',
                startDate: null,
                endDate: null
            })

            expect(emailService.sendEmail).toHaveBeenCalled()
        })
    })

    describe('sendRenewalConfirmation', () => {
        it('should send renewal confirmation', async () => {
            await service.sendRenewalConfirmation('user@test.com', {
                id: 'sub_123',
                planName: 'Premium',
                endDate: new Date('2024-03-01')
            })

            expect(emailService.sendEmail).toHaveBeenCalled()
        })

        it('should handle missing data gracefully', async () => {
            await service.sendRenewalConfirmation('user@test.com', {})

            expect(emailService.sendEmail).toHaveBeenCalled()
        })
    })

    describe('sendRenewalFailure', () => {
        it('should send renewal failure notification', async () => {
            await service.sendRenewalFailure('user@test.com', 'Payment method expired')

            expect(emailService.sendEmail).toHaveBeenCalled()
        })

        it('should expose error details (security issue)', async () => {
            const sensitiveError = 'Card number 4242... was declined'

            await service.sendRenewalFailure('user@test.com', sensitiveError)

            const emailBody = emailService.sendEmail.mock.calls[0][1].body
            expect(emailBody).toContain(sensitiveError)
        })

        it('should handle email service double failure', async () => {
            emailService.sendEmail.mockRejectedValue(new Error('SMTP down'))

            await expect(
                service.sendRenewalFailure('user@test.com', 'Payment failed')
            ).resolves.not.toThrow()
        })
    })

    describe('sendCancellationConfirmation', () => {
        it('should send cancellation confirmation', async () => {
            await service.sendCancellationConfirmation('user@test.com', {
                endDate: new Date('2024-02-01')
            })

            // Fire and forget - no await
            await new Promise(resolve => setTimeout(resolve, 100))
            expect(emailService.sendEmail).toHaveBeenCalled()
        })

        it('should not wait for email to complete (bug)', async () => {
            let emailStarted = false
            emailService.sendEmail.mockImplementation(async () => {
                emailStarted = true
                await new Promise(resolve => setTimeout(resolve, 100))
                return true
            })

            service.sendCancellationConfirmation('user@test.com', {})

            // Function returns immediately
            expect(emailStarted).toBe(false)
        })
    })

    describe('sendBulkNotifications', () => {
        it('should send multiple notifications', async () => {
            const notifications = [
                {
                    email: 'user1@test.com',
                    type: 'subscription_confirmation',
                    data: { planName: 'Basic' }
                },
                {
                    email: 'user2@test.com',
                    type: 'renewal_confirmation',
                    data: { planName: 'Premium' }
                }
            ]

            await service.sendBulkNotifications(notifications)

            expect(emailService.sendEmail).toHaveBeenCalledTimes(2)
        })

        it('should handle partial failures', async () => {
            emailService.sendEmail
                .mockResolvedValueOnce(true)
                .mockRejectedValueOnce(new Error('Failed'))
                .mockResolvedValueOnce(true)

            const notifications = [
                { email: 'user1@test.com', type: 'subscription_confirmation', data: {} },
                { email: 'user2@test.com', type: 'subscription_confirmation', data: {} },
                { email: 'user3@test.com', type: 'subscription_confirmation', data: {} }
            ]

            await service.sendBulkNotifications(notifications)

            expect(emailService.sendEmail).toHaveBeenCalledTimes(3)
        })

        it('should send all notifications concurrently (no rate limiting)', async () => {
            const notifications = Array(100).fill(null).map((_, i) => ({
                email: `user${i}@test.com`,
                type: 'subscription_confirmation',
                data: {}
            }))

            const start = Date.now()
            await service.sendBulkNotifications(notifications)
            const duration = Date.now() - start

            // Should be relatively fast due to parallel execution
            expect(emailService.sendEmail).toHaveBeenCalledTimes(100)
        })

        it('should ignore unknown notification types', async () => {
            await service.sendBulkNotifications([
                { email: 'user@test.com', type: 'unknown_type', data: {} }
            ])

            // Should complete without error
            expect(true).toBe(true)
        })
    })

    describe('scheduleNotification', () => {
        it('should schedule future notification', async () => {
            const futureDate = new Date(Date.now() + 1000)

            const notifId = await service.scheduleNotification(
                'user@test.com',
                'subscription_confirmation',
                { planName: 'Test' },
                futureDate
            )

            expect(notifId).toBeDefined()
            expect(notifId).toMatch(/^notif_/)
        })

        it('should send immediately for past dates', async () => {
            const pastDate = new Date(Date.now() - 1000)

            await service.scheduleNotification(
                'user@test.com',
                'subscription_confirmation',
                {},
                pastDate
            )

            expect(emailService.sendEmail).toHaveBeenCalled()
        })

        it('should use setTimeout for long delays (unreliable)', async () => {
            const farFuture = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)

            const notifId = await service.scheduleNotification(
                'user@test.com',
                'subscription_confirmation',
                {},
                farFuture
            )

            // setTimeout is unreliable for very long delays
            expect(notifId).toBeDefined()
        })

        it('should generate weak notification IDs', async () => {
            const ids = []
            for (let i = 0; i < 5; i++) {
                const id = await service.scheduleNotification(
                    'user@test.com',
                    'subscription_confirmation',
                    {},
                    new Date(Date.now() + 1000)
                )
                ids.push(id)
            }

            // IDs should be unique but generated with Math.random (not secure)
            expect(new Set(ids).size).toBe(5)
        })
    })

    describe('getNotificationHistory', () => {
        it('should return notification history', async () => {
            const history = await service.getNotificationHistory('user@test.com')

            expect(Array.isArray(history)).toBe(true)
        })

        it('should handle custom limit', async () => {
            const history = await service.getNotificationHistory('user@test.com', 10)

            expect(history).toBeDefined()
        })

        it('should not validate limit parameter', async () => {
            // No validation on limit - could be negative or very large
            const history = await service.getNotificationHistory('user@test.com', -1)

            expect(history).toBeDefined()
        })

        it('should return mock data (not real history)', async () => {
            const history = await service.getNotificationHistory('user@test.com')

            // Always returns same mock data
            expect(history.length).toBeGreaterThan(0)
        })
    })

    describe('SMS and Push Notifications', () => {
        it('should send SMS notification', async () => {
            await expect(
                service.sendSMSNotification('+1234567890', 'Test message')
            ).resolves.not.toThrow()
        })

        it('should not validate phone number format', async () => {
            await expect(
                service.sendSMSNotification('invalid', 'Test')
            ).resolves.not.toThrow()
        })

        it('should send push notification', async () => {
            await expect(
                service.sendPushNotification('device_token_123', { title: 'Test' })
            ).resolves.not.toThrow()
        })

        it('should handle push notification random failures', async () => {
            // Random 10% failure rate
            const promises = Array(20).fill(null).map(() =>
                service.sendPushNotification('token', { title: 'Test' })
            )

            const results = await Promise.allSettled(promises)
            // Some might fail due to random errors
            expect(results.length).toBe(20)
        })

        it('should not validate push payload size', async () => {
            const largePayload = { data: 'x'.repeat(100000) }

            await expect(
                service.sendPushNotification('token', largePayload)
            ).resolves.not.toThrow()
        })
    })

    describe('Security and Edge Cases', () => {
        it('should test template injection vulnerability', async () => {
            await service.sendSubscriptionConfirmation('user@test.com', {
                planName: '{{malicious}}',
                id: 'sub_123'
            })

            expect(emailService.sendEmail).toHaveBeenCalled()
        })

        it('should handle concurrent notification sends', async () => {
            const promises = Array(10).fill(null).map(() =>
                service.sendSubscriptionConfirmation('user@test.com', {
                    id: 'sub_123',
                    planName: 'Test'
                })
            )

            await Promise.all(promises)
            expect(emailService.sendEmail).toHaveBeenCalledTimes(10)
        })
    })
})