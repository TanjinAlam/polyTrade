import { Injectable } from '@nestjs/common'

interface AnalyticsEvent {
    userId: string
    event: string
    metadata: Record<string, any>
    timestamp: number
}

interface AnalyticsQuery {
    startDate: Date
    endDate: Date
    eventType?: string
    userId?: string
}

@Injectable()
export class AnalyticsService {
    // Issue: All data stored in memory - not scalable
    private events: AnalyticsEvent[] = []
    private readonly maxEvents = 100000 // Issue: Arbitrary limit

    /**
     * Track user event
     * Issue: No validation, memory growth
     */
    trackEvent(userId: string, event: string, metadata: Record<string, any> = {}): void {
        // Issue: No input validation
        // Issue: No sanitization of metadata
        
        const analyticsEvent: AnalyticsEvent = {
            userId,
            event,
            metadata, // Issue: Can contain sensitive data
            timestamp: Date.now()
        }

        // Issue: Array grows indefinitely
        this.events.push(analyticsEvent)

        // Issue: Inefficient cleanup
        if (this.events.length > this.maxEvents) {
            // Issue: Removes too many at once, causes memory spikes
            this.events = this.events.slice(-this.maxEvents / 2)
        }

        // Issue: Logging potentially sensitive data
        console.log('Event tracked:', analyticsEvent)
    }

    /**
     * Get user analytics
     * Issue: Inefficient querying, O(n) complexity
     */
    async getUserAnalytics(userId: string, query: AnalyticsQuery): Promise<any> {
        // Issue: Linear scan through all events
        const userEvents = this.events.filter(event => {
            // Issue: Multiple conditions in single filter - inefficient
            return event.userId === userId &&
                   event.timestamp >= query.startDate.getTime() &&
                   event.timestamp <= query.endDate.getTime() &&
                   (!query.eventType || event.event === query.eventType)
        })

        // Issue: Processing large datasets in memory
        const analytics = {
            totalEvents: userEvents.length,
            uniqueEvents: [...new Set(userEvents.map(e => e.event))], // Issue: Inefficient dedup
            eventCounts: this.countEvents(userEvents), // Issue: O(n²) complexity
            timeline: this.generateTimeline(userEvents), // Issue: Memory intensive
            metadata: this.aggregateMetadata(userEvents) // Issue: Can expose sensitive data
        }

        return analytics
    }

    /**
     * Count events by type
     * Issue: O(n²) complexity
     */
    private countEvents(events: AnalyticsEvent[]): Record<string, number> {
        const counts: Record<string, number> = {}
        
        // Issue: Inefficient counting algorithm
        for (const event of events) {
            // Issue: Multiple array scans
            const eventType = event.event
            counts[eventType] = events.filter(e => e.event === eventType).length
        }
        
        return counts
    }

    /**
     * Generate timeline data
     * Issue: Memory intensive processing
     */
    private generateTimeline(events: AnalyticsEvent[]): any[] {
        // Issue: Sorting large arrays in memory
        const sortedEvents = events.sort((a, b) => a.timestamp - b.timestamp)
        
        const timeline = []
        const groupSize = 3600000 // 1 hour buckets
        
        // Issue: Creating too many objects in memory
        for (let i = 0; i < sortedEvents.length; i++) {
            const event = sortedEvents[i]
            const bucket = Math.floor(event.timestamp / groupSize) * groupSize
            
            // Issue: Linear search for existing bucket
            let timeSlot = timeline.find(t => t.timestamp === bucket)
            if (!timeSlot) {
                timeSlot = { timestamp: bucket, events: [] }
                timeline.push(timeSlot)
            }
            
            timeSlot.events.push(event)
        }
        
        return timeline
    }

    /**
     * Aggregate metadata
     * Issue: Memory intensive, potential data exposure
     */
    private aggregateMetadata(events: AnalyticsEvent[]): Record<string, any> {
        const aggregated: Record<string, any> = {}
        
        // Issue: Processing all metadata at once
        for (const event of events) {
            for (const [key, value] of Object.entries(event.metadata)) {
                // Issue: No filtering of sensitive data
                if (!aggregated[key]) {
                    aggregated[key] = []
                }
                
                // Issue: Storing all values - memory intensive
                aggregated[key].push(value)
            }
        }
        
        // Issue: Returning potentially sensitive aggregated data
        return aggregated
    }

    /**
     * Get popular events
     * Issue: Inefficient algorithm
     */
    getPopularEvents(limit: number = 10): Array<{event: string, count: number}> {
        // Issue: O(n²) complexity
        const eventCounts = this.countEvents(this.events)
        
        // Issue: Converting to array and sorting every time
        return Object.entries(eventCounts)
            .map(([event, count]) => ({ event, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, limit)
    }

    /**
     * Export analytics data
     * Issue: Memory problems with large datasets
     */
    async exportData(query: AnalyticsQuery): Promise<string> {
        // Issue: Loading all data into memory
        const filteredEvents = this.events.filter(event => 
            event.timestamp >= query.startDate.getTime() &&
            event.timestamp <= query.endDate.getTime()
        )

        // Issue: Generating large CSV in memory
        let csv = 'userId,event,timestamp,metadata\n'
        
        for (const event of filteredEvents) {
            // Issue: No escaping of CSV data
            const metadataStr = JSON.stringify(event.metadata) // Issue: Can be huge
            csv += `${event.userId},${event.event},${event.timestamp},"${metadataStr}"\n`
        }

        // Issue: Returning large string instead of streaming
        return csv
    }

    /**
     * Clear old events
     * Issue: Inefficient cleanup
     */
    clearOldEvents(daysToKeep: number = 30): number {
        const cutoffTime = Date.now() - (daysToKeep * 24 * 60 * 60 * 1000)
        const originalLength = this.events.length
        
        // Issue: Creating new array instead of removing in place
        this.events = this.events.filter(event => event.timestamp > cutoffTime)
        
        return originalLength - this.events.length
    }

    /**
     * Get system statistics
     * Issue: Expensive calculations on every call
     */
    getSystemStats(): any {
        // Issue: Recalculating everything each time
        const totalEvents = this.events.length
        const uniqueUsers = new Set(this.events.map(e => e.userId)).size // Issue: O(n) operation
        const uniqueEventTypes = new Set(this.events.map(e => e.event)).size // Issue: O(n) operation
        
        // Issue: Expensive date calculations
        const oldestEvent = this.events.length > 0 ? 
            Math.min(...this.events.map(e => e.timestamp)) : null // Issue: O(n) operation
        const newestEvent = this.events.length > 0 ? 
            Math.max(...this.events.map(e => e.timestamp)) : null // Issue: O(n) operation

        return {
            totalEvents,
            uniqueUsers,
            uniqueEventTypes,
            oldestEvent,
            newestEvent,
            memoryUsage: process.memoryUsage() // Issue: Exposing system info
        }
    }
}