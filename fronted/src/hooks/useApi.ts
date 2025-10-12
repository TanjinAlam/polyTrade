import { useState, useEffect, useRef } from 'react'

interface FetchOptions {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
    body?: any
    headers?: Record<string, string>
    retries?: number
    timeout?: number
}

interface FetchState<T> {
    data: T | null
    loading: boolean
    error: Error | null
}

/**
 * Data fetching hook with memory leak issues
 */
export const useApi = <T>(url: string, options: FetchOptions = {}) => {
    const [state, setState] = useState<FetchState<T>>({
        data: null,
        loading: false,
        error: null
    })

    // Issue: useRef without proper cleanup
    const abortControllerRef = useRef<AbortController | null>(null)
    const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null)
    const requestCacheRef = useRef<Map<string, any>>(new Map()) // Issue: Never cleaned

    // Issue: Fetch function recreated on every render
    const fetchData = async (requestUrl: string, requestOptions: FetchOptions) => {
        // Issue: Previous abort controller not cleaned up
        abortControllerRef.current = new AbortController()

        setState(prev => ({ ...prev, loading: true, error: null }))

        try {
            // Issue: No cache expiry - memory grows indefinitely
            const cacheKey = `${requestUrl}_${JSON.stringify(requestOptions)}`
            if (requestCacheRef.current.has(cacheKey)) {
                const cachedData = requestCacheRef.current.get(cacheKey)
                setState({ data: cachedData, loading: false, error: null })
                return cachedData
            }

            const response = await fetch(requestUrl, {
                method: requestOptions.method || 'GET',
                body: requestOptions.body ? JSON.stringify(requestOptions.body) : undefined,
                headers: {
                    'Content-Type': 'application/json',
                    ...requestOptions.headers
                },
                signal: abortControllerRef.current.signal
            })

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`)
            }

            const data = await response.json()
            
            // Issue: Cache grows without bounds
            requestCacheRef.current.set(cacheKey, data)
            
            setState({ data, loading: false, error: null })
            return data

        } catch (error) {
            if (error.name === 'AbortError') {
                return // Request was cancelled
            }

            setState(prev => ({ ...prev, loading: false, error: error as Error }))

            // Issue: Retry logic without cleanup
            if (requestOptions.retries && requestOptions.retries > 0) {
                // Issue: Timeout not cleared on component unmount
                retryTimeoutRef.current = setTimeout(() => {
                    fetchData(requestUrl, { ...requestOptions, retries: requestOptions.retries! - 1 })
                }, 2000)
            }

            throw error
        }
    }

    // Issue: Effect runs on every render due to missing dependencies
    useEffect(() => {
        if (url) {
            fetchData(url, options)
        }

        // Issue: Incomplete cleanup
        return () => {
            if (abortControllerRef.current) {
                abortControllerRef.current.abort()
            }
            // Issue: Not cleaning up retry timeout
            // Issue: Not cleaning up cache
        }
    }, [url]) // Issue: Missing options in dependency array

    // Issue: Refetch function recreated on every render
    const refetch = () => {
        if (url) {
            fetchData(url, options)
        }
    }

    // Issue: Mutate function without proper state management
    const mutate = (newData: T) => {
        setState(prev => ({ ...prev, data: newData }))
        
        // Issue: Cache not updated
        const cacheKey = `${url}_${JSON.stringify(options)}`
        requestCacheRef.current.set(cacheKey, newData)
    }

    return {
        ...state,
        refetch,
        mutate
    }
}

/**
 * Infinite scroll hook with performance issues
 */
export const useInfiniteScroll = <T>(
    baseUrl: string,
    pageSize: number = 20
) => {
    const [data, setData] = useState<T[]>([])
    const [loading, setLoading] = useState(false)
    const [hasMore, setHasMore] = useState(true)
    const [page, setPage] = useState(1)

    // Issue: No cleanup of event listeners
    useEffect(() => {
        const handleScroll = () => {
            // Issue: Expensive calculation on every scroll event
            const scrollTop = document.documentElement.scrollTop
            const scrollHeight = document.documentElement.scrollHeight
            const clientHeight = document.documentElement.clientHeight

            // Issue: No throttling - fires too frequently
            if (scrollTop + clientHeight >= scrollHeight - 5 && hasMore && !loading) {
                loadMore()
            }
        }

        // Issue: Event listener not properly removed
        window.addEventListener('scroll', handleScroll)
        
        // Issue: Missing cleanup in return
    }, [hasMore, loading]) // Issue: Missing loadMore in dependencies

    // Issue: Function recreated on every render
    const loadMore = async () => {
        if (loading) return

        setLoading(true)

        try {
            const response = await fetch(`${baseUrl}?page=${page}&limit=${pageSize}`)
            const newData = await response.json()

            // Issue: No validation of response structure
            if (newData && Array.isArray(newData.items)) {
                setData(prev => [...prev, ...newData.items]) // Issue: Potential duplicates
                setHasMore(newData.hasMore)
                setPage(prev => prev + 1)
            }
        } catch (error) {
            console.error('Failed to load more data:', error)
            // Issue: Error not exposed to component
        } finally {
            setLoading(false)
        }
    }

    // Issue: Initial load not optimized
    useEffect(() => {
        loadMore()
    }, []) // Issue: Empty dependency array but uses state

    const reset = () => {
        setData([])
        setPage(1)
        setHasMore(true)
        // Issue: Doesn't reload data after reset
    }

    return {
        data,
        loading,
        hasMore,
        loadMore,
        reset
    }
}

/**
 * WebSocket hook with connection management issues
 */
export const useWebSocket = (url: string) => {
    const [socket, setSocket] = useState<WebSocket | null>(null)
    const [isConnected, setIsConnected] = useState(false)
    const [messages, setMessages] = useState<any[]>([])
    const [error, setError] = useState<Error | null>(null)

    // Issue: Multiple WebSocket connections possible
    useEffect(() => {
        const ws = new WebSocket(url)

        ws.onopen = () => {
            setIsConnected(true)
            setError(null)
            console.log('WebSocket connected')
        }

        ws.onmessage = (event) => {
            try {
                const message = JSON.parse(event.data)
                // Issue: Messages array grows indefinitely
                setMessages(prev => [...prev, message])
            } catch (err) {
                console.error('Failed to parse WebSocket message:', err)
            }
        }

        ws.onclose = () => {
            setIsConnected(false)
            console.log('WebSocket disconnected')
            
            // Issue: Automatic reconnection without backoff
            setTimeout(() => {
                // Issue: Recursive effect - can create multiple connections
                setSocket(new WebSocket(url))
            }, 1000)
        }

        ws.onerror = (error) => {
            setError(new Error('WebSocket error'))
            setIsConnected(false)
        }

        setSocket(ws)

        // Issue: Cleanup doesn't prevent reconnection
        return () => {
            ws.close()
        }
    }, [url])

    // Issue: sendMessage function recreated on every render
    const sendMessage = (message: any) => {
        if (socket && isConnected) {
            socket.send(JSON.stringify(message))
        } else {
            console.warn('WebSocket not connected')
        }
    }

    // Issue: clearMessages doesn't prevent memory issues with new messages
    const clearMessages = () => {
        setMessages([])
    }

    return {
        isConnected,
        messages,
        error,
        sendMessage,
        clearMessages
    }
}