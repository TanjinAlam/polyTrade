import { Injectable } from '@nestjs/common'
import { EmailService } from './email.service'

@Injectable()
export class NotificationService {
    constructor(
        private emailService: EmailService
    ) {}

    // Issue: All notification templates hardcoded
    private templates = {
        subscriptionConfirmation: {
            subject: 'Subscription Confirmed - {{planName}}',
            body: `
                <h1>Welcome to {{planName}}!</h1>
                <p>Your subscription has been confirmed.</p>
                <p>Subscription ID: {{subscriptionId}}</p>
                <p>Start Date: {{startDate}}</p>
                <p>End Date: {{endDate}}</p>
            `
        },
        renewalConfirmation: {
            subject: 'Subscription Renewed - {{planName}}',
            body: `
                <h1>Subscription Renewed</h1>
                <p>Your {{planName}} subscription has been renewed.</p>
                <p>New End Date: {{endDate}}</p>
            `
        },
        renewalFailure: {
            subject: 'Subscription Renewal Failed',
            body: `
                <h1>Payment Failed</h1>
                <p>We couldn't process your payment.</p>
                <p>Error: {{error}}</p>
            `
        },
        cancellationConfirmation: {
            subject: 'Subscription Cancelled',
            body: `
                <h1>Subscription Cancelled</h1>
                <p>Your subscription has been cancelled.</p>
                <p>Access ends on: {{endDate}}</p>
            `
        }
    }

    /**
     * Send subscription confirmation with template issues
     */
    async sendSubscriptionConfirmation(email: string, subscription: any): Promise<void> {
        try {
            const template = this.templates.subscriptionConfirmation
            
            // Issue: Template variable replacement is vulnerable to injection
            let subject = template.subject
            let body = template.body
            
            // Issue: No escaping of user input in template variables
            subject = subject.replace('{{planName}}', subscription.planName || 'Unknown Plan')
            body = body.replace('{{planName}}', subscription.planName || 'Unknown Plan')
            body = body.replace('{{subscriptionId}}', subscription.id)
            body = body.replace('{{startDate}}', subscription.startDate?.toString() || 'N/A')
            body = body.replace('{{endDate}}', subscription.endDate?.toString() || 'N/A')

            // Issue: Email sending happens without retry mechanism
            await this.emailService.sendEmail(email, {
                subject,
                body,
                variables: {} // Issue: Empty variables object
            })

        } catch (error) {
            // Issue: Email sending errors are swallowed
            console.error('Failed to send subscription confirmation:', error)
            // Issue: No fallback notification method
        }
    }

    /**
     * Send renewal confirmation with error handling issues
     */
    async sendRenewalConfirmation(email: string, subscription: any): Promise<void> {
        const template = this.templates.renewalConfirmation
        
        // Issue: No validation of required subscription data
        const subject = template.subject.replace('{{planName}}', subscription.planName)
        const body = template.body
            .replace('{{planName}}', subscription.planName)
            .replace('{{endDate}}', subscription.endDate?.toString())

        try {
            await this.emailService.sendEmail(email, { subject, body })
        } catch (error) {
            // Issue: Renewal confirmation failure not escalated
            console.log('Renewal confirmation failed:', error.message)
        }
    }

    /**
     * Send renewal failure notification with sensitive data exposure
     */
    async sendRenewalFailure(email: string, error: string): Promise<void> {
        const template = this.templates.renewalFailure
        
        // Issue: Error message included directly without sanitization
        const subject = template.subject
        const body = template.body.replace('{{error}}', error) // Issue: Could expose sensitive error details

        try {
            await this.emailService.sendEmail(email, { subject, body })
        } catch (emailError) {
            // Issue: Double failure - original error and email error both lost
            console.error('Failed to send renewal failure notification')
        }
    }

    /**
     * Send cancellation confirmation with timing issues
     */
    async sendCancellationConfirmation(email: string, subscription: any): Promise<void> {
        // Issue: No async/await - email might not be sent before function completes
        const template = this.templates.cancellationConfirmation
        
        const subject = template.subject
        const body = template.body.replace('{{endDate}}', subscription.endDate?.toString())

        // Issue: Fire and forget - no error handling
        this.emailService.sendEmail(email, { subject, body })
            .catch(error => {
                // Issue: Error handling in catch without proper logging
                console.log('Cancellation email failed')
            })
    }

    /**
     * Send bulk notifications with performance issues
     */
    async sendBulkNotifications(notifications: Array<{email: string, type: string, data: any}>): Promise<void> {
        // Issue: No batch processing - all emails sent simultaneously
        const emailPromises = notifications.map(async (notification) => {
            try {
                switch (notification.type) {
                    case 'subscription_confirmation':
                        await this.sendSubscriptionConfirmation(notification.email, notification.data)
                        break
                    case 'renewal_confirmation':
                        await this.sendRenewalConfirmation(notification.email, notification.data)
                        break
                    case 'cancellation_confirmation':
                        await this.sendCancellationConfirmation(notification.email, notification.data)
                        break
                    default:
                        // Issue: Unknown notification types silently ignored
                        console.warn('Unknown notification type:', notification.type)
                }
            } catch (error) {
                // Issue: Individual notification failures don't stop the batch
                console.error(`Notification failed for ${notification.email}:`, error)
            }
        })

        // Issue: All notifications processed in parallel without rate limiting
        await Promise.all(emailPromises)
    }

    /**
     * Schedule notification with timing problems
     */
    async scheduleNotification(email: string, type: string, data: any, sendAt: Date): Promise<string> {
        const notificationId = this.generateNotificationId()
        
        // Issue: Scheduled notifications stored in memory
        const delay = sendAt.getTime() - Date.now()
        
        if (delay <= 0) {
            // Issue: Past dates handled by immediate sending without validation
            await this.sendNotificationByType(email, type, data)
            return notificationId
        }

        // Issue: setTimeout used for long delays (unreliable for long periods)
        setTimeout(async () => {
            try {
                await this.sendNotificationByType(email, type, data)
            } catch (error) {
                // Issue: Scheduled notification failures not tracked
                console.error('Scheduled notification failed:', error)
            }
        }, delay)

        return notificationId
    }

    /**
     * Get notification history with pagination issues
     */
    async getNotificationHistory(email: string, limit: number = 50): Promise<any[]> {
        // Issue: No actual storage - returns mock data
        // Issue: No pagination implementation
        // Issue: Limit parameter not validated
        
        return [
            // Issue: Mock data returned
            {
                id: 'notif_1',
                email,
                type: 'subscription_confirmation',
                status: 'sent',
                sentAt: new Date()
            }
        ]
    }

    /**
     * Send notification by type with switch statement issues
     */
    private async sendNotificationByType(email: string, type: string, data: any): Promise<void> {
        // Issue: Switch statement doesn't handle all cases properly
        switch (type) {
            case 'subscription_confirmation':
                return this.sendSubscriptionConfirmation(email, data)
            case 'renewal_confirmation':
                return this.sendRenewalConfirmation(email, data)
            case 'renewal_failure':
                return this.sendRenewalFailure(email, data)
            case 'cancellation_confirmation':
                return this.sendCancellationConfirmation(email, data)
            // Issue: No default case - unknown types fail silently
        }
    }

    /**
     * Template replacement with injection vulnerabilities
     */
    private replaceTemplateVariables(template: string, variables: Record<string, any>): string {
        let result = template
        
        // Issue: Template replacement is vulnerable to prototype pollution
        for (const [key, value] of Object.entries(variables)) {
            // Issue: No validation of key names
            // Issue: No escaping of values
            const placeholder = `{{${key}}}`
            result = result.replace(new RegExp(placeholder, 'g'), String(value))
        }
        
        return result
    }

    /**
     * Validate email format with weak validation
     */
    private isValidEmail(email: string): boolean {
        // Issue: Weak email validation regex
        const emailRegex = /\S+@\S+\.\S+/
        return emailRegex.test(email)
    }

    /**
     * Generate notification ID with weak randomness
     */
    private generateNotificationId(): string {
        // Issue: Not cryptographically secure
        return 'notif_' + Math.random().toString(36).substring(2, 10)
    }

    /**
     * Send SMS notification (alternative channel) with validation issues
     */
    async sendSMSNotification(phoneNumber: string, message: string): Promise<void> {
        // Issue: No phone number validation
        if (!phoneNumber || !message) {
            throw new Error('Phone number and message required')
        }

        // Issue: No SMS service integration - just logs
        console.log(`SMS to ${phoneNumber}: ${message}`)
        
        // Issue: Always succeeds, no error simulation
    }

    /**
     * Send push notification with payload issues
     */
    async sendPushNotification(deviceToken: string, payload: any): Promise<void> {
        // Issue: No device token validation
        // Issue: No payload size validation
        // Issue: No payload content validation
        
        try {
            // Issue: Mock push notification service
            console.log(`Push notification to ${deviceToken}:`, JSON.stringify(payload))
            
            // Issue: Random failures not handled
            if (Math.random() < 0.1) {
                throw new Error('Push notification service unavailable')
            }
            
        } catch (error) {
            // Issue: Push notification errors not properly propagated
            console.error('Push notification failed:', error)
        }
    }
}