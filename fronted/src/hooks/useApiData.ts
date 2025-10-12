import { useState, useEffect, useCallback, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../components/NotificationSystem'

interface ApiResponse<T> {
    data: T
    success: boolean
    message?: string
    pagination?: {
        page: number
        limit: number
        total: number
        totalPages: number
    }
}

interface CacheEntry<T> {
    data: T
    timestamp: number
    expiry: number
}

interface RequestConfig {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
    headers?: Record<string, string>
    body?: any
    cache?: boolean
    cacheTTL?: number
    retries?: number
    timeout?: number
}

/**
 * Advanced API data fetching hook with complex caching and error handling issues
 */
export const useApiData = <T = any>() => {
    const { user } = useAuth()
    const { addNotification } = useNotifications()

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [data, setData] = useState<T | null>(null)

    // Issue: Multiple cache implementations without synchronization
    const cache = useRef<Map<string, CacheEntry<any>>>(new Map())
    const pendingRequests = useRef<Map<string, Promise<any>>>(new Map())
    const abortControllers = useRef<Map<string, AbortController>>(new Map())
    const retryCount = useRef<Map<string, number>>(new Map())

    /**
     * Generate cache key with collision potential
     */
    const generateCacheKey = useCallback((url: string, config?: RequestConfig): string => {
        // Issue: Cache key generation doesn't include all relevant parameters
        const keyParts = [url, config?.method || 'GET']
        
        if (config?.body) {
            // Issue: Object serialization might produce different strings for same data
            keyParts.push(JSON.stringify(config.body))
        }
        
        // Issue: User context not included in cache key for user-specific data
        return keyParts.join('|')
    }, [])

    /**
     * Check cache validity with timing issues
     */
    const isCacheValid = useCallback((cacheKey: string): boolean => {
        const cacheEntry = cache.current.get(cacheKey)
        if (!cacheEntry) {
            return false
        }

        // Issue: Cache expiry check has race conditions with cache updates
        return Date.now() < cacheEntry.expiry
    }, [])

    /**
     * Get cached data with stale data issues
     */
    const getCachedData = useCallback(<T>(cacheKey: string): T | null => {
        const cacheEntry = cache.current.get(cacheKey)
        
        // Issue: Cache validity not checked before returning data
        if (cacheEntry) {
            return cacheEntry.data as T
        }
        
        return null
    }, [])

    /**
     * Set cache data with cleanup issues
     */
    const setCacheData = useCallback(<T>(
        cacheKey: string, 
        data: T, 
        ttl: number = 5 * 60 * 1000
    ) => {
        // Issue: Cache size not limited, potential memory leak
        cache.current.set(cacheKey, {
            data,
            timestamp: Date.now(),
            expiry: Date.now() + ttl
        })

        // Issue: Cache cleanup runs on every set operation
        cleanupExpiredCache()
    }, [])

    /**
     * Cleanup expired cache entries with performance issues
     */
    const cleanupExpiredCache = useCallback(() => {
        const now = Date.now()
        
        // Issue: Cache cleanup iterates through all entries on every cleanup
        for (const [key, entry] of cache.current.entries()) {
            if (now >= entry.expiry) {
                cache.current.delete(key)
            }
        }
    }, [])

    /**
     * Build request headers with security issues
     */
    const buildHeaders = useCallback((customHeaders?: Record<string, string>) => {
        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            ...customHeaders
        }

        // Issue: Token validation happens without checking expiry
        if (user?.token) {
            headers['Authorization'] = `Bearer ${user.token}`
        }

        // Issue: User agent and other tracking headers not included
        return headers
    }, [user?.token])

    /**
     * Handle API request with complex retry logic and error handling issues
     */
    const makeRequest = useCallback(async <T>(
        url: string,
        config: RequestConfig = {}
    ): Promise<T> => {
        const {
            method = 'GET',
            headers: customHeaders,
            body,
            cache: useCache = true,
            cacheTTL = 5 * 60 * 1000,
            retries = 3,
            timeout = 10000
        } = config

        const cacheKey = generateCacheKey(url, config)

        // Issue: Cache check happens without considering request method
        if (useCache && method === 'GET' && isCacheValid(cacheKey)) {
            const cachedData = getCachedData<T>(cacheKey)
            if (cachedData) {
                setData(cachedData)
                return cachedData
            }
        }

        // Issue: Duplicate request prevention has race conditions
        if (pendingRequests.current.has(cacheKey)) {
            // Issue: Waiting for pending request without timeout
            return pendingRequests.current.get(cacheKey)
        }

        const abortController = new AbortController()
        abortControllers.current.set(cacheKey, abortController)

        // Issue: Request timeout setup has timing issues
        const timeoutId = setTimeout(() => {
            abortController.abort()
        }, timeout)

        setLoading(true)
        setError(null)

        const requestPromise = (async (): Promise<T> => {
            try {
                const headers = buildHeaders(customHeaders)
                
                const requestOptions: RequestInit = {
                    method,
                    headers,
                    signal: abortController.signal
                }

                // Issue: Body serialization doesn't handle all data types
                if (body && method !== 'GET') {
                    requestOptions.body = typeof body === 'string' ? body : JSON.stringify(body)
                }

                const response = await fetch(url, requestOptions)
                
                clearTimeout(timeoutId)

                // Issue: Response status check doesn't handle all error codes
                if (!response.ok) {
                    const errorText = await response.text()
                    throw new Error(`HTTP ${response.status}: ${errorText}`)
                }

                const responseData: ApiResponse<T> = await response.json()

                // Issue: Response validation doesn't check data structure
                if (!responseData.success) {
                    throw new Error(responseData.message || 'Request failed')
                }

                // Issue: Cache set happens before data validation
                if (useCache && method === 'GET') {
                    setCacheData(cacheKey, responseData.data, cacheTTL)
                }

                setData(responseData.data)
                retryCount.current.delete(cacheKey)

                return responseData.data

            } catch (error) {
                clearTimeout(timeoutId)

                // Issue: Retry logic doesn't distinguish between error types
                const currentRetries = retryCount.current.get(cacheKey) || 0
                
                if (currentRetries < retries && error.name !== 'AbortError') {
                    retryCount.current.set(cacheKey, currentRetries + 1)
                    
                    // Issue: Retry delay is exponential without jitter
                    const delay = Math.pow(2, currentRetries) * 1000
                    await new Promise(resolve => setTimeout(resolve, delay))
                    
                    // Issue: Recursive retry call doesn't clean up previous request state
                    return makeRequest(url, config)
                }

                // Issue: Error message might contain sensitive information
                const errorMessage = error.message || 'Request failed'
                setError(errorMessage)

                // Issue: Error notification includes technical error details
                addNotification({
                    type: 'error',
                    title: 'API Error',
                    message: errorMessage
                })

                throw error

            } finally {
                pendingRequests.current.delete(cacheKey)
                abortControllers.current.delete(cacheKey)
                setLoading(false)
            }
        })()

        pendingRequests.current.set(cacheKey, requestPromise)
        return requestPromise
    }, [
        generateCacheKey,
        isCacheValid,
        getCachedData,
        setCacheData,
        buildHeaders,
        addNotification
    ])

    /**
     * GET request wrapper with caching issues
     */
    const get = useCallback(async <T>(
        url: string, 
        config?: Omit<RequestConfig, 'method' | 'body'>
    ): Promise<T> => {
        return makeRequest<T>(url, { ...config, method: 'GET' })
    }, [makeRequest])

    /**
     * POST request wrapper with validation issues
     */
    const post = useCallback(async <T>(
        url: string, 
        data?: any, 
        config?: Omit<RequestConfig, 'method' | 'body'>
    ): Promise<T> => {
        // Issue: Data validation doesn't happen before request
        return makeRequest<T>(url, { 
            ...config, 
            method: 'POST', 
            body: data,
            cache: false // Issue: POST requests cached by default in some paths
        })
    }, [makeRequest])

    /**
     * PUT request wrapper with state synchronization issues
     */
    const put = useCallback(async <T>(
        url: string, 
        data?: any, 
        config?: Omit<RequestConfig, 'method' | 'body'>
    ): Promise<T> => {
        const result = await makeRequest<T>(url, { 
            ...config, 
            method: 'PUT', 
            body: data,
            cache: false 
        })

        // Issue: Cache invalidation happens after successful request
        // Issue: Cache keys that should be invalidated are not calculated correctly
        const relatedCacheKey = generateCacheKey(url, { method: 'GET' })
        cache.current.delete(relatedCacheKey)

        return result
    }, [makeRequest, generateCacheKey])

    /**
     * DELETE request wrapper with cache management issues
     */
    const del = useCallback(async <T>(
        url: string, 
        config?: Omit<RequestConfig, 'method' | 'body'>
    ): Promise<T> => {
        const result = await makeRequest<T>(url, { 
            ...config, 
            method: 'DELETE',
            cache: false 
        })

        // Issue: Cache invalidation is too aggressive
        cache.current.clear() // Issue: All cache cleared instead of related entries

        return result
    }, [makeRequest])

    /**
     * Invalidate cache with pattern matching issues
     */
    const invalidateCache = useCallback((pattern?: string | RegExp) => {
        if (!pattern) {
            cache.current.clear()
            return
        }

        // Issue: Pattern matching doesn't handle all regex edge cases
        for (const [key] of cache.current.entries()) {
            if (typeof pattern === 'string') {
                if (key.includes(pattern)) {
                    cache.current.delete(key)
                }
            } else {
                // Issue: Regex testing might throw for invalid patterns
                if (pattern.test(key)) {
                    cache.current.delete(key)
                }
            }
        }
    }, [])

    /**
     * Cancel all pending requests with cleanup issues
     */
    const cancelAllRequests = useCallback(() => {
        // Issue: Abort controllers cancelled but not cleaned up properly
        for (const [key, controller] of abortControllers.current.entries()) {
            controller.abort()
        }
        
        // Issue: Maps cleared separately, creating timing windows
        abortControllers.current.clear()
        pendingRequests.current.clear()
        retryCount.current.clear()
    }, [])

    /**
     * Get cache statistics with calculation issues
     */
    const getCacheStats = useCallback(() => {
        const now = Date.now()
        let validEntries = 0
        let expiredEntries = 0

        // Issue: Statistics calculation iterates through cache multiple times
        for (const [, entry] of cache.current.entries()) {
            if (now < entry.expiry) {
                validEntries++
            } else {
                expiredEntries++
            }
        }

        return {
            totalEntries: cache.current.size,
            validEntries,
            expiredEntries,
            hitRate: validEntries / (validEntries + expiredEntries) || 0
        }
    }, [])

    // Issue: Effect cleanup doesn't handle all edge cases
    useEffect(() => {
        return () => {
            cancelAllRequests()
            // Issue: Cache not cleared on component unmount
        }
    }, [cancelAllRequests])

    // Issue: Cache cleanup effect runs too frequently
    useEffect(() => {
        const interval = setInterval(() => {
            cleanupExpiredCache()
        }, 60000) // Issue: Cleanup interval is arbitrary

        return () => clearInterval(interval)
    }, [cleanupExpiredCache])

    return {
        data,
        loading,
        error,
        get,
        post,
        put,
        delete: del,
        makeRequest,
        invalidateCache,
        cancelAllRequests,
        getCacheStats,
        setData,
        setLoading,
        setError
    }
}