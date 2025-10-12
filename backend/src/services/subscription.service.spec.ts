import { Test, TestingModule } from '@nestjs/testing'
import { getRepositoryToken } from '@nestjs/typeorm'
import { BadRequestException } from '@nestjs/common'
import { Repository } from 'typeorm'

import { SubscriptionService } from './subscription.service'
import { User } from '../modules/user/entities/user.entity'
import { Magazine } from '../modules/magazine/entities/magazine.entity'
import { BillingService } from './billing.service'
import { NotificationService } from './notification.service'
import { DiscountService } from './discount.service'

class UserRepoMock {
  findOne = jest.fn()
}
class MagazineRepoMock {
  findOne = jest.fn()
}

class BillingServiceMock {
  processPayment = jest.fn().mockResolvedValue({ transactionId: 'txn_1', status: 'success' })
  cancelRecurring = jest.fn().mockResolvedValue(undefined)
}
class NotificationServiceMock {
  sendSubscriptionConfirmation = jest.fn().mockResolvedValue(undefined)
  sendRenewalConfirmation = jest.fn().mockResolvedValue(undefined)
  sendRenewalFailure = jest.fn().mockResolvedValue(undefined)
  sendCancellationConfirmation = jest.fn().mockResolvedValue(undefined)
}
class DiscountServiceMock {
  validateDiscount = jest.fn()
  useDiscount = jest.fn().mockResolvedValue(true)
}

describe('SubscriptionService', () => {
  let service: SubscriptionService
  let userRepo: jest.Mocked<UserRepoMock>
  let magazineRepo: jest.Mocked<MagazineRepoMock>
  let billing: jest.Mocked<BillingServiceMock>
  let notify: jest.Mocked<NotificationServiceMock>
  let discount: jest.Mocked<DiscountServiceMock>

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionService,
        { provide: getRepositoryToken(User), useClass: UserRepoMock },
        { provide: getRepositoryToken(Magazine), useClass: MagazineRepoMock },
        { provide: BillingService, useClass: BillingServiceMock },
        { provide: NotificationService, useClass: NotificationServiceMock },
        { provide: DiscountService, useClass: DiscountServiceMock },
      ]
    }).compile()

    service = module.get(SubscriptionService)
    userRepo = module.get(getRepositoryToken(User))
    magazineRepo = module.get(getRepositoryToken(Magazine))
    billing = module.get(BillingService) as any
    notify = module.get(NotificationService) as any
    discount = module.get(DiscountService) as any

    userRepo.findOne.mockResolvedValue({ id: 'user1', email: 'user@test.com' } as any)
  })

  afterEach(() => jest.restoreAllMocks())

  it('should create subscription and call billing and notifications', async () => {
    discount.validateDiscount.mockResolvedValue(null) // no discount

    const result = await service.createSubscription({
      userId: 'user1',
      planId: 'basic',
      paymentMethod: 'pm_1',
      autoRenew: true
    })

    expect(result).toHaveProperty('status', 'active')
    expect(billing.processPayment).toHaveBeenCalledWith({
      userId: 'user1',
      amount: expect.any(Number),
      paymentMethod: 'pm_1',
      description: expect.stringContaining('Subscription')
    })
    expect(notify.sendSubscriptionConfirmation).toHaveBeenCalled()
  })

  it('BUG: discount is used without await which leads to NaN billing amount', async () => {
    // validateDiscount returns a Promise, but service code doesn't await it
    discount.validateDiscount.mockResolvedValue({ amount: 5, type: 'fixed' } as any)

    await service.createSubscription({
      userId: 'user1',
      planId: 'basic',
      paymentMethod: 'pm_1',
      autoRenew: false,
      discountCode: 'SAVE5'
    })

    // amount likely becomes NaN due to using Promise like an object
    const args = billing.processPayment.mock.calls[0][0]
    expect(Number.isNaN(args.amount)).toBe(true)
  })

  it('should renew subscription and send renewal confirmation', async () => {
    // getSubscription is internal but returns a stubbed object in implementation
    const result = await service.renewSubscription('sub-1')
    expect(result).toBeDefined()
    expect(notify.sendRenewalConfirmation).toHaveBeenCalled()
  })

  it('should cancel subscription, stop recurring billing and send cancellation email', async () => {
    const result = await service.cancelSubscription('sub-1', 'no longer needed')
    expect(result).toBeDefined()
    expect(billing.cancelRecurring).toHaveBeenCalled()
    expect(notify.sendCancellationConfirmation).toHaveBeenCalled()
  })

  it('hasAccessToMagazine returns true for active subscription with read feature', async () => {
    // Spy inner private methods to control data
    jest.spyOn<any, any>(service as any, 'findUserSubscriptions').mockResolvedValue([
      { status: 'active', endDate: new Date(Date.now() + 86400000), planId: 'basic' }
    ])
    magazineRepo.findOne.mockResolvedValue({ id: 'mag1' } as any)

    const res = await service.hasAccessToMagazine('user1', 'mag1')
    expect(res).toBe(true)
  })

  it('processAutoRenewals triggers renewals for expiring subscriptions', async () => {
    jest.spyOn<any, any>(service as any, 'getExpiringSubscriptions').mockResolvedValue([
      { id: 's1', autoRenew: true },
      { id: 's2', autoRenew: true },
      { id: 's3', autoRenew: false },
    ])
    const renewSpy = jest.spyOn(service, 'renewSubscription').mockResolvedValue({} as any)

    await service.processAutoRenewals()

    expect(renewSpy).toHaveBeenCalledTimes(2)
  })
})