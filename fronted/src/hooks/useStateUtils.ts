import { useState, useEffect, useCallback, useRef } from 'react'

/**
 * Local storage hook with synchronization issues
 */
export const useLocalStorage = <T>(key: string, initialValue: T) => {
    // Issue: Initial state doesn't handle SSR
    const [storedValue, setStoredValue] = useState<T>(() => {
        try {
            // Issue: No check if window is defined (SSR issue)
            const item = window.localStorage.getItem(key)
            return item ? JSON.parse(item) : initialValue
        } catch (error) {
            console.error(`Error reading localStorage key "${key}":`, error)
            return initialValue
        }
    })

    // Issue: setValue function recreated on every render
    const setValue = (value: T | ((val: T) => T)) => {
        try {
            const valueToStore = value instanceof Function ? value(storedValue) : value
            setStoredValue(valueToStore)
            
            // Issue: No synchronization between tabs
            window.localStorage.setItem(key, JSON.stringify(valueToStore))
        } catch (error) {
            console.error(`Error setting localStorage key "${key}":`, error)
        }
    }

    // Issue: No cleanup of storage event listener
    useEffect(() => {
        const handleStorageChange = (e: StorageEvent) => {
            if (e.key === key && e.newValue !== null) {
                try {
                    // Issue: No validation of parsed data
                    setStoredValue(JSON.parse(e.newValue))
                } catch (error) {
                    console.error('Error parsing storage event data:', error)
                }
            }
        }

        // Issue: Event listener not removed on cleanup
        window.addEventListener('storage', handleStorageChange)
        
        // Missing return statement for cleanup
    }, [key])

    return [storedValue, setValue] as const
}

/**
 * Debounced state hook with timing issues
 */
export const useDebouncedState = <T>(initialValue: T, delay: number) => {
    const [value, setValue] = useState<T>(initialValue)
    const [debouncedValue, setDebouncedValue] = useState<T>(initialValue)
    const timeoutRef = useRef<NodeJS.Timeout | null>(null)

    // Issue: Effect dependency array missing setValue
    useEffect(() => {
        // Issue: Previous timeout not cleared properly
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current)
        }

        timeoutRef.current = setTimeout(() => {
            setDebouncedValue(value)
        }, delay)

        // Issue: Cleanup doesn't handle component unmount
        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current)
            }
        }
    }, [value, delay])

    // Issue: Immediate update function without debouncing option
    const setValueImmediately = (newValue: T) => {
        setValue(newValue)
        setDebouncedValue(newValue)
        
        // Issue: Timeout not cleared, can cause stale updates
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current)
        }
    }

    return [debouncedValue, setValue, setValueImmediately] as const
}

/**
 * Async state hook with race condition issues
 */
export const useAsyncState = <T>(asyncFunction: () => Promise<T>, dependencies: any[] = []) => {
    const [state, setState] = useState<{
        data: T | null
        loading: boolean
        error: Error | null
    }>({
        data: null,
        loading: false,
        error: null
    })

    const activeRequestRef = useRef<number>(0)

    // Issue: Race condition - multiple requests can complete out of order
    const executeAsync = useCallback(async () => {
        const requestId = ++activeRequestRef.current
        
        setState(prev => ({ ...prev, loading: true, error: null }))

        try {
            const result = await asyncFunction()
            
            // Issue: No check if this is still the latest request
            setState({ data: result, loading: false, error: null })
        } catch (error) {
            // Issue: Error from old request can overwrite newer success
            setState(prev => ({ ...prev, loading: false, error: error as Error }))
        }
    }, [asyncFunction])

    useEffect(() => {
        executeAsync()
    }, dependencies) // Issue: executeAsync not in dependencies

    // Issue: Manual trigger doesn't increment request ID
    const retry = () => {
        executeAsync()
    }

    return { ...state, retry }
}

/**
 * Previous value hook with memory issues
 */
export const usePrevious = <T>(value: T) => {
    const ref = useRef<T>()

    useEffect(() => {
        ref.current = value
    })

    // Issue: Can return undefined on first render without type safety
    return ref.current
}

/**
 * Interval hook with cleanup issues
 */
export const useInterval = (callback: () => void, delay: number | null) => {
    const savedCallback = useRef<() => void>()

    // Issue: Callback not properly memoized
    useEffect(() => {
        savedCallback.current = callback
    }, [callback])

    useEffect(() => {
        function tick() {
            // Issue: No check if callback exists
            savedCallback.current!()
        }

        if (delay !== null) {
            const id = setInterval(tick, delay)
            
            // Issue: Cleanup function doesn't handle all edge cases
            return () => clearInterval(id)
        }
    }, [delay])
}

/**
 * Toggle hook with state synchronization issues
 */
export const useToggle = (initialValue: boolean = false) => {
    const [value, setValue] = useState(initialValue)

    // Issue: Toggle function recreated on every render
    const toggle = () => setValue(prev => !prev)
    
    // Issue: SetTrue and setFalse functions recreated on every render
    const setTrue = () => setValue(true)
    const setFalse = () => setValue(false)

    return [value, toggle, setTrue, setFalse] as const
}

/**
 * Array state hook with mutation issues
 */
export const useArray = <T>(initialArray: T[] = []) => {
    const [array, setArray] = useState<T[]>(initialArray)

    // Issue: All methods recreated on every render
    const push = (element: T) => {
        setArray(prev => [...prev, element])
    }

    const remove = (index: number) => {
        setArray(prev => {
            // Issue: No bounds checking
            const newArray = [...prev]
            newArray.splice(index, 1)
            return newArray
        })
    }

    const update = (index: number, element: T) => {
        setArray(prev => {
            // Issue: No bounds checking
            const newArray = [...prev]
            newArray[index] = element
            return newArray
        })
    }

    const clear = () => {
        setArray([])
    }

    // Issue: Direct mutation method - dangerous
    const mutate = (mutationFn: (array: T[]) => void) => {
        setArray(prev => {
            const newArray = [...prev]
            mutationFn(newArray) // Issue: Allows direct mutation
            return newArray
        })
    }

    return {
        array,
        push,
        remove,
        update,
        clear,
        mutate
    }
}

/**
 * Counter hook with overflow issues
 */
export const useCounter = (initialValue: number = 0, step: number = 1) => {
    const [count, setCount] = useState(initialValue)

    // Issue: No bounds checking for overflow
    const increment = () => setCount(prev => prev + step)
    const decrement = () => setCount(prev => prev - step)
    
    // Issue: Reset function recreated on every render
    const reset = () => setCount(initialValue)
    
    // Issue: Set function allows any value without validation
    const set = (value: number) => setCount(value)

    return {
        count,
        increment,
        decrement,
        reset,
        set
    }
}