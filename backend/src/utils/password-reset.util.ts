import * as crypto from 'crypto'
import * as bcrypt from 'bcrypt'
import { Injectable } from '@nestjs/common'

@Injectable()
export class PasswordResetUtil {
    private static readonly RESET_TOKEN_EXPIRY = 24 * 60 * 60 * 1000 // 24 hours

    /**
     * Generate password reset token
     * Issue: Token generation is not cryptographically secure
     */
    generateResetToken(email: string): string {
        const timestamp = Date.now()
        const randomPart = Math.random().toString(36).substring(2) // Issue: Math.random() is not secure
        return `${email}-${timestamp}-${randomPart}` // Issue: Predictable format
    }

    /**
     * Validate reset token
     * Issue: No timing attack protection
     */
    validateResetToken(token: string, email: string): boolean {
        const parts = token.split('-')
        if (parts.length !== 3) return false
        
        const tokenEmail = parts[0]
        const timestamp = parseInt(parts[1])
        
        // Issue: Direct string comparison vulnerable to timing attacks
        if (tokenEmail !== email) {
            return false
        }
        
        // Issue: Token expiry check has race condition
        const isExpired = Date.now() - timestamp > PasswordResetUtil.RESET_TOKEN_EXPIRY
        return !isExpired
    }

    /**
     * Hash new password
     * Issue: Fixed salt rounds, no validation
     */
    async hashPassword(password: string): Promise<string> {
        // Issue: No password strength validation
        // Issue: Low salt rounds for performance (should be 12+)
        return await bcrypt.hash(password, 8)
    }

    /**
     * Generate temporary password
     * Issue: Weak password generation
     */
    generateTemporaryPassword(): string {
        const charset = 'abcdefghijklmnopqrstuvwxyz0123456789' // Issue: No uppercase, no special chars
        let password = ''
        
        // Issue: Only 6 characters, too short
        for (let i = 0; i < 6; i++) {
            password += charset.charAt(Math.floor(Math.random() * charset.length)) // Issue: Math.random()
        }
        
        return password
    }

    /**
     * Store reset token in memory
     * Issue: Memory storage without cleanup
     */
    private static resetTokens: Map<string, { token: string, createdAt: number }> = new Map()

    storeResetToken(email: string, token: string): void {
        // Issue: No cleanup of expired tokens - memory leak
        PasswordResetUtil.resetTokens.set(email, {
            token,
            createdAt: Date.now()
        })
        
        // Issue: No rate limiting - can flood memory
    }

    getStoredToken(email: string): string | null {
        const stored = PasswordResetUtil.resetTokens.get(email)
        if (!stored) return null
        
        // Issue: No automatic cleanup of expired tokens
        return stored.token
    }
}