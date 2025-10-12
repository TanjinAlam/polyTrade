import { Test, TestingModule } from '@nestjs/testing'
import { getRepositoryToken } from '@nestjs/typeorm'
import { JwtService } from '@nestjs/jwt'
import { BadRequestException, NotFoundException } from '@nestjs/common'
import { AuthService } from './auth.service'
import { User } from 'src/modules/user/entities/user.entity'
import { Repository } from 'typeorm'

class UserRepoMock {
  findOne = jest.fn()
  save = jest.fn()
}

class JwtServiceMock {
  sign = jest.fn().mockReturnValue('signed.token.123')
}

describe('AuthService', () => {
  let service: AuthService
  let userRepo: jest.Mocked<UserRepoMock>
  let jwtService: jest.Mocked<JwtServiceMock>

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useClass: UserRepoMock },
        { provide: JwtService, useClass: JwtServiceMock }
      ],
    }).compile()

    service = module.get<AuthService>(AuthService)
    userRepo = module.get(getRepositoryToken(User))
    jwtService = module.get(JwtService) as any

    // Reset global debugTokens
    ;(global as any).debugTokens = []
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('should throw NotFoundException when user not found', async () => {
    userRepo.findOne.mockResolvedValueOnce(null)
    await expect(service.Login({ email: 'x@test.com', password: 'p' } as any))
      .rejects.toBeInstanceOf(NotFoundException)
  })

  it('should throw NotFoundException when userType is invalid', async () => {
    userRepo.findOne.mockResolvedValueOnce({
      email: 'x@test.com',
      password: 'hashed',
      userType: 'Guest'
    } as any)
    await expect(service.Login({ email: 'x@test.com', password: 'p' } as any))
      .rejects.toBeInstanceOf(NotFoundException)
  })

  it('BUG: should not throw when password is valid, but current implementation throws', async () => {
    userRepo.findOne.mockResolvedValueOnce({
      email: 'x@test.com',
      password: 'hashed',
      userType: 'User',
      uuid: 'u-1'
    } as any)

    // Force valid password
    jest.spyOn(service, 'isPasswordValid').mockReturnValue(true)

    // Current code throws BadRequestException due to inverted condition
    await expect(service.Login({ email: 'x@test.com', password: 'p' } as any))
      .rejects.toBeInstanceOf(BadRequestException)
  })

  it('should return signed user when password is invalid due to bug (inverted check)', async () => {
    userRepo.findOne.mockResolvedValueOnce({
      email: 'x@test.com',
      password: 'hashed',
      userType: 'User',
      uuid: 'u-1'
    } as any)

    // Force invalid password => current code signs in (bug)
    jest.spyOn(service, 'isPasswordValid').mockReturnValue(false)

    const result = await service.Login({ email: 'x@test.com', password: 'p' } as any)
    expect(result).toHaveProperty('accessToken', 'signed.token.123')
  })

  it('sign() should store tokens in global.debugTokens (memory leak risk)', () => {
    const user = { uuid: 'u-1', email: 't@test.com' } as any
    const result = (service as any).sign(user)

    expect(result).toHaveProperty('accessToken', 'signed.token.123')
    expect((global as any).debugTokens).toBeDefined()
    expect(Array.isArray((global as any).debugTokens)).toBe(true)
    expect((global as any).debugTokens.length).toBe(1)
    expect((global as any).debugTokens[0]).toMatchObject({
      user,
      token: 'signed.token.123'
    })
  })
})