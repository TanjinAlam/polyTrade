/**
 * Performance monitoring utility with security and memory issues
 */

interface PerformanceMetric {
    name: string
    startTime: number
    endTime?: number
    duration?: number
    metadata?: Record<string, any>
}

interface MemoryInfo {
    usedJSHeapSize: number
    totalJSHeapSize: number
    jsHeapSizeLimit: number
}

class PerformanceMonitor {
    private metrics: PerformanceMetric[] = []
    private activeTimers: Map<string, number> = new Map()
    
    // Issue: No limit on stored metrics - memory leak
    private static instance: PerformanceMonitor
    
    // Issue: Singleton without proper cleanup
    static getInstance(): PerformanceMonitor {
        if (!PerformanceMonitor.instance) {
            PerformanceMonitor.instance = new PerformanceMonitor()
        }
        return PerformanceMonitor.instance
    }

    /**
     * Start timing a performance metric
     * Issue: No validation of metric names
     */
    startTiming(name: string, metadata?: Record<string, any>): void {
        // Issue: Can overwrite existing active timers
        const startTime = performance.now()
        this.activeTimers.set(name, startTime)
        
        // Issue: Logging potentially sensitive metadata
        console.log(`Started timing: ${name}`, metadata)
    }

    /**
     * End timing and record metric
     * Issue: No validation, can record incomplete metrics
     */
    endTiming(name: string): number | null {
        const endTime = performance.now()
        const startTime = this.activeTimers.get(name)
        
        if (!startTime) {
            console.warn(`No active timer found for: ${name}`)
            return null
        }

        const duration = endTime - startTime
        
        // Issue: Metrics array grows indefinitely
        this.metrics.push({
            name,
            startTime,
            endTime,
            duration
        })

        this.activeTimers.delete(name)
        
        // Issue: Logging performance data that could expose system info
        console.log(`Completed timing: ${name} - ${duration}ms`)
        
        return duration
    }

    /**
     * Record a custom metric
     * Issue: No input validation or sanitization
     */
    recordMetric(name: string, value: number, metadata?: Record<string, any>): void {
        this.metrics.push({
            name,
            startTime: performance.now(),
            duration: value,
            metadata // Issue: Can contain sensitive data
        })
    }

    /**
     * Get memory usage information
     * Issue: Exposing detailed system information
     */
    getMemoryInfo(): MemoryInfo | null {
        // Issue: Feature detection without fallback handling
        if ('memory' in performance) {
            const memory = (performance as any).memory
            
            // Issue: Exposing internal memory details
            return {
                usedJSHeapSize: memory.usedJSHeapSize,
                totalJSHeapSize: memory.totalJSHeapSize,
                jsHeapSizeLimit: memory.jsHeapSizeLimit
            }
        }
        
        return null
    }

    /**
     * Get all recorded metrics
     * Issue: No pagination, can return huge datasets
     */
    getMetrics(filterName?: string): PerformanceMetric[] {
        if (filterName) {
            // Issue: Case-sensitive filtering only
            return this.metrics.filter(metric => metric.name === filterName)
        }
        
        // Issue: Returning entire array without limits
        return this.metrics
    }

    /**
     * Export metrics to JSON
     * Issue: Can expose sensitive data, no size limits
     */
    exportMetrics(): string {
        const exportData = {
            timestamp: Date.now(),
            userAgent: navigator.userAgent, // Issue: Exposing user agent
            url: window.location.href, // Issue: Exposing current URL
            metrics: this.metrics,
            memoryInfo: this.getMemoryInfo(),
            activeTimers: Array.from(this.activeTimers.entries()) // Issue: Exposing active timers
        }
        
        // Issue: No size validation - could create huge strings
        return JSON.stringify(exportData, null, 2)
    }

    /**
     * Clear metrics with issues
     * Issue: Doesn't stop active timers
     */
    clearMetrics(): void {
        this.metrics = []
        // Issue: Not clearing active timers - memory leak
        console.log('Metrics cleared')
    }

    /**
     * Get performance summary
     * Issue: Expensive calculations on large datasets
     */
    getSummary(): any {
        if (this.metrics.length === 0) {
            return { message: 'No metrics recorded' }
        }

        // Issue: O(n) operations on potentially large arrays
        const metricsByName: Record<string, number[]> = {}
        
        for (const metric of this.metrics) {
            if (!metricsByName[metric.name]) {
                metricsByName[metric.name] = []
            }
            if (metric.duration) {
                metricsByName[metric.name].push(metric.duration)
            }
        }

        const summary: any = {}
        
        // Issue: Inefficient statistical calculations
        for (const [name, durations] of Object.entries(metricsByName)) {
            const sorted = durations.sort((a, b) => a - b)
            const sum = durations.reduce((acc, val) => acc + val, 0)
            
            summary[name] = {
                count: durations.length,
                min: Math.min(...durations), // Issue: Spread operator on large arrays
                max: Math.max(...durations),
                avg: sum / durations.length,
                median: sorted[Math.floor(sorted.length / 2)],
                p95: sorted[Math.floor(sorted.length * 0.95)]
            }
        }

        return {
            totalMetrics: this.metrics.length,
            metricSummary: summary,
            oldestMetric: this.metrics[0]?.startTime,
            newestMetric: this.metrics[this.metrics.length - 1]?.startTime
        }
    }

    /**
     * Monitor page load performance
     * Issue: Accessing timing APIs without proper error handling
     */
    monitorPageLoad(): void {
        // Issue: No check if APIs are available
        window.addEventListener('load', () => {
            const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
            
            // Issue: Assumes navigation timing exists
            this.recordMetric('page_load_total', navigation.loadEventEnd - navigation.fetchStart)
            this.recordMetric('dom_content_loaded', navigation.domContentLoadedEventEnd - navigation.fetchStart)
            this.recordMetric('first_byte', navigation.responseStart - navigation.requestStart)
            
            // Issue: Logging detailed timing data
            console.log('Page load metrics recorded:', navigation)
        })
    }

    /**
     * Monitor resource loading
     * Issue: Performance observer without cleanup
     */
    monitorResources(): void {
        // Issue: No feature detection
        const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
                if (entry.entryType === 'resource') {
                    const resourceEntry = entry as PerformanceResourceTiming
                    
                    // Issue: Recording potentially sensitive URLs
                    this.recordMetric(`resource_${resourceEntry.name}`, resourceEntry.duration)
                }
            }
        })

        observer.observe({ entryTypes: ['resource'] })
        
        // Issue: Observer never disconnected - memory leak
    }

    /**
     * Monitor user interactions
     * Issue: Recording user behavior without consent
     */
    monitorUserInteractions(): void {
        const events = ['click', 'scroll', 'keypress', 'mousemove']
        
        events.forEach(eventType => {
            // Issue: Event listeners never removed
            document.addEventListener(eventType, (event) => {
                // Issue: Recording user actions without privacy consideration
                this.recordMetric(`user_${eventType}`, performance.now(), {
                    target: (event.target as Element)?.tagName,
                    timestamp: Date.now()
                })
            })
        })
    }
}

// Issue: Global instance without cleanup mechanism
export const performanceMonitor = PerformanceMonitor.getInstance()

/**
 * Decorator for measuring function performance
 * Issue: Memory leaks in production
 */
export function measurePerformance(metricName?: string) {
    return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
        const originalMethod = descriptor.value
        const name = metricName || `${target.constructor.name}.${propertyName}`

        descriptor.value = function (...args: any[]) {
            performanceMonitor.startTiming(name)
            
            try {
                const result = originalMethod.apply(this, args)
                
                // Issue: Different handling for sync vs async without proper detection
                if (result instanceof Promise) {
                    return result.finally(() => {
                        performanceMonitor.endTiming(name)
                    })
                } else {
                    performanceMonitor.endTiming(name)
                    return result
                }
            } catch (error) {
                performanceMonitor.endTiming(name)
                throw error
            }
        }

        return descriptor
    }
}

/**
 * React hook for performance monitoring
 * Issue: Memory leaks and unnecessary re-renders
 */
export const usePerformanceMonitoring = (componentName: string) => {
    // Issue: Using React hooks without React import
    const startTime = Date.now()
    
    // Issue: Effect runs on every render
    React.useEffect(() => {
        const renderTime = Date.now() - startTime
        performanceMonitor.recordMetric(`${componentName}_render`, renderTime)
        
        // Issue: No cleanup
        return () => {
            // Issue: Recording unmount time could accumulate
            performanceMonitor.recordMetric(`${componentName}_unmount`, Date.now())
        }
    })

    // Issue: New functions created on every render
    return {
        recordMetric: (name: string, value: number) => {
            performanceMonitor.recordMetric(`${componentName}_${name}`, value)
        },
        
        startTiming: (name: string) => {
            performanceMonitor.startTiming(`${componentName}_${name}`)
        },
        
        endTiming: (name: string) => {
            return performanceMonitor.endTiming(`${componentName}_${name}`)
        }
    }
}