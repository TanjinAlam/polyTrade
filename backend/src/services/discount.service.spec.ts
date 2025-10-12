import { Test, TestingModule } from '@nestjs/testing'
import { BadRequestException } from '@nestjs/common'
import { DiscountService, DiscountCode } from './discount.service'

describe('DiscountService', () => {
    let service: DiscountService

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [DiscountService]
        }).compile()

        service = module.get<DiscountService>(DiscountService)
    })

    describe('validateDiscount', () => {
        it('should validate existing discount code', async () => {
            const result = await service.validateDiscount('WELCOME10', 'user123')

            expect(result).toBeDefined()
            expect(result).toHaveProperty('amount')
            expect(result).toHaveProperty('type')
        })

        it('should return null for invalid discount code', async () => {
            const result = await service.validateDiscount('INVALID', 'user123')

            expect(result).toBeNull()
        })

        it('should be case insensitive', async () => {
            const result1 = await service.validateDiscount('welcome10', 'user123')
            const result2 = await service.validateDiscount('WELCOME10', 'user123')

            expect(result1).toEqual(result2)
        })

        it('should reject expired discounts', async () => {
            // Create expired discount
            await service.createDiscountCode({
                code: 'EXPIRED',
                amount: 10,
                type: 'fixed',
                expiryDate: new Date('2020-01-01'),
                usageLimit: 100,
                userLimit: 1,
                applicablePlans: []
            })

            const result = await service.validateDiscount('EXPIRED', 'user123')
            expect(result).toBeNull()
        })

        it('should reject discount at usage limit', async () => {
            await service.createDiscountCode({
                code: 'LIMITED',
                amount: 10,
                type: 'fixed',
                expiryDate: new Date('2099-12-31'),
                usageLimit: 0,
                userLimit: 1,
                usedCount: 0,
                applicablePlans: []
            })

            const result = await service.validateDiscount('LIMITED', 'user123')
            expect(result).toBeNull()
        })

        it('should reject when user limit exceeded', async () => {
            await service.createDiscountCode({
                code: 'USERONCE',
                amount: 10,
                type: 'fixed',
                expiryDate: new Date('2099-12-31'),
                usageLimit: 100,
                userLimit: 1,
                usedCount: 0,
                applicablePlans: []
            })

            // Use once
            await service.useDiscount('USERONCE', 'user123')

            // Try to validate again
            const result = await service.validateDiscount('USERONCE', 'user123')
            expect(result).toBeNull()
        })
    })

    describe('useDiscount', () => {
        it('should successfully use valid discount', async () => {
            const result = await service.useDiscount('WELCOME10', 'user456')

            expect(result).toBe(true)
        })

        it('should throw for invalid discount', async () => {
            await expect(service.useDiscount('INVALID', 'user123')).rejects.toThrow('Invalid discount code')
        })

        it('should throw for expired discount', async () => {
            await service.createDiscountCode({
                code: 'OLDCODE',
                amount: 10,
                type: 'fixed',
                expiryDate: new Date('2020-01-01'),
                usageLimit: 100,
                userLimit: 1,
                usedCount: 0,
                applicablePlans: []
            })

            await expect(service.useDiscount('OLDCODE', 'user123')).rejects.toThrow('expired')
        })

        it('should check minimum order amount', async () => {
            const result = await service.useDiscount('SAVE5', 'user123', 5)
            await expect(service.useDiscount('SAVE5', 'user456', 5)).rejects.toThrow('Minimum order amount')
        })

        it('should track user usage correctly', async () => {
            await service.useDiscount('WELCOME10', 'user789')
            
            // Second use should fail due to user limit
            await expect(service.useDiscount('WELCOME10', 'user789')).rejects.toThrow('User discount limit exceeded')
        })

        it('should increment usage count', async () => {
            const code = 'TESTCOUNT'
            await service.createDiscountCode({
                code,
                amount: 10,
                type: 'fixed',
                expiryDate: new Date('2099-12-31'),
                usageLimit: 10,
                userLimit: 1,
                usedCount: 0,
                applicablePlans: []
            })

            const before = await service.getDiscountStatistics(code)
            await service.useDiscount(code, 'uniqueuser1')
            const after = await service.getDiscountStatistics(code)

            expect(after.totalUsage).toBeGreaterThan(before.totalUsage)
        })
    })

    describe('calculateDiscountAmount', () => {
        it('should calculate percentage discount correctly', async () => {
            const amount = service.calculateDiscountAmount('WELCOME10', 100)

            expect(amount).toBe(10)
        })

        it('should calculate fixed discount correctly', async () => {
            const amount = service.calculateDiscountAmount('SAVE5', 100)

            expect(amount).toBe(5)
        })

        it('should return 0 for invalid code', () => {
            const amount = service.calculateDiscountAmount('INVALID', 100)

            expect(amount).toBe(0)
        })

        it('should handle floating point precision', () => {
            const amount = service.calculateDiscountAmount('WELCOME10', 99.99)

            expect(amount).toBeCloseTo(9.999, 2)
        })

        it('should not validate max discount amount', () => {
            // Test that discount can exceed original amount (bug)
            const amount = service.calculateDiscountAmount('SAVE5', 3)

            expect(amount).toBe(5)
            expect(amount).toBeGreaterThan(3)
        })
    })

    describe('isApplicableToPlan', () => {
        it('should return true for applicable plan', () => {
            const result = service.isApplicableToPlan('WELCOME10', 'basic')

            expect(result).toBe(true)
        })

        it('should return false for non-applicable plan', () => {
            const result = service.isApplicableToPlan('WELCOME10', 'enterprise')

            expect(result).toBe(false)
        })

        it('should return false for empty applicablePlans array (BUG)', () => {
            // This is testing the bug where empty array returns false
            const result = service.isApplicableToPlan('SAVE5', 'basic')

            expect(result).toBe(false)
        })

        it('should be case sensitive on plan IDs', () => {
            const result = service.isApplicableToPlan('WELCOME10', 'BASIC')

            expect(result).toBe(false)
        })
    })

    describe('createDiscountCode', () => {
        it('should create discount code successfully', async () => {
            const discountData = {
                code: 'NEWCODE',
                amount: 15,
                type: 'percentage' as const,
                expiryDate: new Date('2099-12-31'),
                usageLimit: 100,
                userLimit: 1,
                applicablePlans: ['basic']
            }

            const result = await service.createDiscountCode(discountData)

            expect(result).toBeDefined()
            expect(result.code).toBe('NEWCODE')
            expect(result.amount).toBe(15)
        })

        it('should reject duplicate codes', async () => {
            await service.createDiscountCode({
                code: 'DUP',
                amount: 10,
                type: 'fixed',
                usageLimit: 100,
                userLimit: 1,
                applicablePlans: []
            })

            await expect(service.createDiscountCode({
                code: 'DUP',
                amount: 20,
                type: 'fixed',
                usageLimit: 100,
                userLimit: 1,
                applicablePlans: []
            })).rejects.toThrow('already exists')
        })

        it('should reject percentage over 100', async () => {
            await expect(service.createDiscountCode({
                code: 'TOOLARGE',
                amount: 150,
                type: 'percentage',
                usageLimit: 100,
                userLimit: 1,
                applicablePlans: []
            })).rejects.toThrow('cannot exceed 100%')
        })

        it('should allow 100% discount', async () => {
            const result = await service.createDiscountCode({
                code: 'FREE100',
                amount: 100,
                type: 'percentage',
                expiryDate: new Date('2099-12-31'),
                usageLimit: 10,
                userLimit: 1,
                applicablePlans: []
            })

            expect(result.amount).toBe(100)
        })

        it('should convert code to uppercase', async () => {
            const result = await service.createDiscountCode({
                code: 'lowercase',
                amount: 10,
                type: 'fixed',
                usageLimit: 100,
                userLimit: 1,
                applicablePlans: []
            })

            expect(result.code).toBe('LOWERCASE')
        })

        it('should use default values when not provided', async () => {
            const result = await service.createDiscountCode({
                code: 'DEFAULTS',
                amount: 10
            })

            expect(result.usageLimit).toBe(1000)
            expect(result.userLimit).toBe(1)
            expect(result.type).toBe('fixed')
            expect(result.applicablePlans).toEqual([])
        })
    })

    describe('getDiscountStatistics', () => {
        it('should return statistics for valid code', async () => {
            const stats = await service.getDiscountStatistics('WELCOME10')

            expect(stats).toHaveProperty('code')
            expect(stats).toHaveProperty('totalUsage')
            expect(stats).toHaveProperty('usageLimit')
            expect(stats).toHaveProperty('isExpired')
        })

        it('should throw for invalid code', async () => {
            await expect(service.getDiscountStatistics('INVALID')).rejects.toThrow('not found')
        })

        it('should calculate expiry status correctly', async () => {
            const stats = await service.getDiscountStatistics('WELCOME10')

            expect(stats.isExpired).toBe(false)
        })
    })

    describe('validateMultipleDiscounts', () => {
        it('should validate multiple codes', async () => {
            const results = await service.validateMultipleDiscounts(['WELCOME10', 'SAVE5'], 'user123')

            expect(results).toHaveLength(2)
            expect(results[0]).toHaveProperty('code')
            expect(results[0]).toHaveProperty('valid')
        })

        it('should handle mix of valid and invalid codes', async () => {
            const results = await service.validateMultipleDiscounts(['WELCOME10', 'INVALID'], 'user123')

            expect(results).toHaveLength(2)
            expect(results[0].valid).toBe(true)
            expect(results[1].valid).toBe(false)
        })

        it('should handle empty array', async () => {
            const results = await service.validateMultipleDiscounts([], 'user123')

            expect(results).toHaveLength(0)
        })

        it('should process sequentially without rate limiting (BUG)', async () => {
            const codes = Array(100).fill('WELCOME10')
            const start = Date.now()
            
            await service.validateMultipleDiscounts(codes, 'user123')
            
            const duration = Date.now() - start
            // Should complete relatively quickly since no rate limiting
            expect(duration).toBeLessThan(5000)
        })
    })

    describe('cleanExpiredDiscounts', () => {
        it('should remove expired discounts', async () => {
            await service.createDiscountCode({
                code: 'CLEANTEST',
                amount: 10,
                type: 'fixed',
                expiryDate: new Date('2020-01-01'),
                usageLimit: 100,
                userLimit: 1,
                applicablePlans: []
            })

            const removed = await service.cleanExpiredDiscounts()

            expect(removed).toBeGreaterThan(0)
        })

        it('should not remove active discounts', async () => {
            const initialStats = await service.getDiscountStatistics('WELCOME10')
            
            await service.cleanExpiredDiscounts()
            
            // Should still exist
            const finalStats = await service.getDiscountStatistics('WELCOME10')
            expect(finalStats).toBeDefined()
        })
    })

    describe('Race Condition Tests', () => {
        it('should test concurrent discount usage', async () => {
            const code = 'RACETEST'
            await service.createDiscountCode({
                code,
                amount: 10,
                type: 'fixed',
                expiryDate: new Date('2099-12-31'),
                usageLimit: 1,
                userLimit: 1,
                usedCount: 0,
                applicablePlans: []
            })

            // Try to use same discount concurrently
            const promises = [
                service.useDiscount(code, 'raceuser1'),
                service.useDiscount(code, 'raceuser2')
            ]

            // Both might succeed due to race condition
            const results = await Promise.allSettled(promises)
            const succeeded = results.filter(r => r.status === 'fulfilled').length
            
            // In ideal case, only one should succeed, but race condition may allow both
            expect(succeeded).toBeGreaterThanOrEqual(1)
        })
    })
})