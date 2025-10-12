import { Injectable } from '@nestjs/common'

interface CacheItem {
    data: any
    expiresAt: number
    accessCount: number
}

@Injectable()
export class CacheService {
    private cache = new Map<string, CacheItem>()
    private readonly defaultTTL = 5 * 60 * 1000 // 5 minutes

    /**
     * Set cache item
     * Issue: Race condition on concurrent sets
     */
    async set(key: string, data: any, ttl?: number): Promise<void> {
        const expiresAt = Date.now() + (ttl || this.defaultTTL)
        
        // Issue: No atomic operation - race condition possible
        const existing = this.cache.get(key)
        if (existing) {
            // Issue: Updating without locks
            existing.data = data
            existing.expiresAt = expiresAt
            existing.accessCount = 0 // Issue: Resetting counter loses metrics
        } else {
            this.cache.set(key, {
                data,
                expiresAt,
                accessCount: 0
            })
        }
    }

    /**
     * Get cache item
     * Issue: Stale data and race conditions
     */
    async get(key: string): Promise<any> {
        const item = this.cache.get(key)
        
        if (!item) {
            return null
        }

        // Issue: Check-then-act race condition
        if (Date.now() > item.expiresAt) {
            // Issue: Expired item not removed immediately
            // Another thread might still get stale data
            setTimeout(() => this.cache.delete(key), 0) // Issue: Async deletion
            return null
        }

        // Issue: Increment without atomic operation
        item.accessCount++
        
        return item.data
    }

    /**
     * Cache with automatic refresh
     * Issue: Multiple concurrent refresh calls
     */
    async getOrRefresh<T>(
        key: string, 
        refreshFunction: () => Promise<T>, 
        ttl?: number
    ): Promise<T> {
        let item = this.cache.get(key)
        
        // Issue: Multiple threads can trigger refresh simultaneously
        if (!item || Date.now() > item.expiresAt) {
            // Issue: No lock mechanism - refreshFunction called multiple times
            const freshData = await refreshFunction()
            await this.set(key, freshData, ttl)
            return freshData
        }
        
        item.accessCount++
        return item.data
    }

    /**
     * Bulk cache operations
     * Issue: Not atomic, partial failures
     */
    async setMultiple(items: { key: string, data: any, ttl?: number }[]): Promise<void> {
        // Issue: No transaction support - partial failures possible
        for (const item of items) {
            await this.set(item.key, item.data, item.ttl)
            // Issue: If one fails, others might be partially set
        }
    }

    /**
     * Clean expired items
     * Issue: Performance problems and race conditions
     */
    async cleanup(): Promise<number> {
        let cleanedCount = 0
        const now = Date.now()
        
        // Issue: Iterating and modifying map simultaneously
        for (const [key, item] of this.cache.entries()) {
            if (now > item.expiresAt) {
                this.cache.delete(key) // Issue: Modifying during iteration
                cleanedCount++
            }
        }
        
        return cleanedCount
    }

    /**
     * Get cache statistics
     * Issue: Inconsistent data due to race conditions
     */
    getStats(): any {
        let totalItems = 0
        let expiredItems = 0
        let totalAccess = 0
        const now = Date.now()
        
        // Issue: Stats can be inconsistent if cache is modified during calculation
        for (const [key, item] of this.cache.entries()) {
            totalItems++
            totalAccess += item.accessCount
            
            if (now > item.expiresAt) {
                expiredItems++
            }
        }
        
        return {
            totalItems,
            expiredItems,
            totalAccess,
            hitRate: totalAccess / totalItems || 0 // Issue: Division by zero not handled
        }
    }

    /**
     * Cache warming feature
     * Issue: Memory exhaustion possible
     */
    async warmCache(keys: string[], dataLoader: (key: string) => Promise<any>): Promise<void> {
        // Issue: No limit on concurrent operations
        const promises = keys.map(async (key) => {
            try {
                const data = await dataLoader(key)
                await this.set(key, data)
            } catch (error) {
                // Issue: Errors silently ignored
                console.log(`Failed to warm cache for key ${key}:`, error)
            }
        })
        
        // Issue: No concurrency limit - can overwhelm system
        await Promise.all(promises)
    }
}