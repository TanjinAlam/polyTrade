import { Test, TestingModule } from '@nestjs/testing'
import { getRepositoryToken } from '@nestjs/typeorm'
import { v4 as uuidv4 } from 'uuid' // Importing the uuidv4 function from the uuid library

import { User } from './entities/user.entity'
import { UserService } from './user.service'
import { Magazine } from '../magazine/entities/magazine.entity'
import { UserMagazineSubscription } from './entities/user-magazine-subscription.entity'
import { UserType } from 'src/common/enums'

class MagazineRepositoryMock {}
class UserMagazineRepositoryMock {}
class userRepositoryMock {
    findOne = jest.fn()
}
describe('UserService', () => {
    let userService: UserService
    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                UserService,
                {
                    provide: getRepositoryToken(User),
                    useClass: userRepositoryMock
                },
                {
                    provide: getRepositoryToken(Magazine),
                    useClass: MagazineRepositoryMock
                },
                {
                    provide: getRepositoryToken(UserMagazineSubscription),
                    useClass: UserMagazineRepositoryMock
                }
            ]
        }).compile()

        userService = module.get<UserService>(UserService)
    })
    it('user service should be defined', () => {
        expect(userService).toBeDefined()
    })

    describe('find registered user by uuid', () => {
        it('find user by UUID', async () => {
            const user = new User(
                'piash',
                'piash.tanjin@gmail.com',
                '123456',
                UserType.User
            )
            ;(userService as any).userRepository.findOne.mockResolvedValueOnce(
                user
            )
            const foundUser = await userService.findOneByUuid(user.uuid)
            expect(foundUser).toEqual(user)
        })
        it('should return undefined if user not found', async () => {
            const randomUuid = uuidv4()
            ;(userService as any).userRepository.findOne.mockResolvedValueOnce(
                undefined
            )
            const foundUser = await userService.findOneByUuid(randomUuid)
            expect(foundUser).toBeUndefined()
        })
    })
})

/**
 * Additional tests for UserService covering new methods and edge cases
 */
describe('UserService - Additional', () => {
    let userService: any
    let userRepo: any
    let magazineRepo: any
    let userMagRepo: any

    describe('searchUsersByName', () => {
        beforeEach(async () => {
            const module: TestingModule = await (await import('@nestjs/testing')).Test.createTestingModule({
                providers: [
                    (await import('./user.service')).UserService,
                    { provide: (await import('@nestjs/typeorm')).getRepositoryToken((await import('./entities/user.entity')).User), useValue: { findOne: jest.fn(), query: jest.fn() } },
                    { provide: (await import('@nestjs/typeorm')).getRepositoryToken((await import('../magazine/entities/magazine.entity')).Magazine), useValue: {} },
                    { provide: (await import('@nestjs/typeorm')).getRepositoryToken((await import('./entities/user-magazine-subscription.entity')).UserMagazineSubscription), useValue: {} }
                ]
            }).compile()

            userService = module.get((await import('./user.service')).UserService)
            userRepo = module.get((await import('@nestjs/typeorm')).getRepositoryToken((await import('./entities/user.entity')).User))
        })

        it('should call raw query with the provided term (potential SQL injection)', async () => {
            userRepo.query.mockResolvedValueOnce([{ id: 1, name: 'Alice' }])
            await userService.searchUsersByName('Alice')
            expect(userRepo.query).toHaveBeenCalledWith(expect.stringContaining("LIKE '%Alice%'"))
        })

        it('should demonstrate lack of sanitization with injection payload', async () => {
            userRepo.query.mockResolvedValueOnce([])
            const payload = "'; DROP TABLE user; --"
            await userService.searchUsersByName(payload)
            const call = userRepo.query.mock.calls[0][0]
            expect(call).toContain(payload)
        })
    })

    describe('subscribeToMagazine', () => {
        beforeEach(async () => {
            const module: TestingModule = await (await import('@nestjs/testing')).Test.createTestingModule({
                providers: [
                    (await import('./user.service')).UserService,
                    { provide: (await import('@nestjs/typeorm')).getRepositoryToken((await import('./entities/user.entity')).User), useValue: { findOne: jest.fn() } },
                    { provide: (await import('@nestjs/typeorm')).getRepositoryToken((await import('../magazine/entities/magazine.entity')).Magazine), useValue: { findOne: jest.fn() } },
                    { provide: (await import('@nestjs/typeorm')).getRepositoryToken((await import('./entities/user-magazine-subscription.entity')).UserMagazineSubscription), useValue: { findOne: jest.fn(), save: jest.fn() } }
                ]
            }).compile()

            const typeorm = await import('@nestjs/typeorm')
            const userEntity = (await import('./entities/user.entity')).User
            const magEntity = (await import('../magazine/entities/magazine.entity')).Magazine
            const subEntity = (await import('./entities/user-magazine-subscription.entity')).UserMagazineSubscription

            userService = module.get((await import('./user.service')).UserService)
            userRepo = module.get(typeorm.getRepositoryToken(userEntity))
            magazineRepo = module.get(typeorm.getRepositoryToken(magEntity))
            userMagRepo = module.get(typeorm.getRepositoryToken(subEntity))

            magazineRepo.findOne.mockResolvedValue({ id: 10, deletedAt: null })
        })

        it('should re-activate previously subscribed magazine', async () => {
            userMagRepo.findOne.mockResolvedValueOnce({ id: 1, status: false })
            userMagRepo.save.mockImplementation(async (sub: any) => ({ ...sub }))

            const dto: any = { magazineId: 10 }
            const req: any = { user: { id: 'u1' } }
            const res = await userService.subscribeToMagazine(dto, req)

            expect(res.status).toBe(true)
            expect(userMagRepo.save).toHaveBeenCalled()
        })

        it('should create new subscription when not previously subscribed', async () => {
            userMagRepo.findOne.mockResolvedValueOnce(null)
            userRepo.findOne.mockResolvedValueOnce({ id: 'u1' })
            userMagRepo.save.mockImplementation(async (sub: any) => ({ ...sub, id: 2, status: true }))

            const dto: any = { magazineId: 10 }
            const req: any = { user: { id: 'u1' } }
            const res = await userService.subscribeToMagazine(dto, req)

            expect(res).toHaveProperty('magazine')
            expect(res).toHaveProperty('user')
            expect(userMagRepo.save).toHaveBeenCalled()
        })
    })
})