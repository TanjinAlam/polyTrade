import { Injectable } from '@nestjs/common'

interface EmailTemplate {
    subject: string
    body: string
    variables?: Record<string, string>
}

@Injectable()
export class EmailService {
    // Issue: Hardcoded credentials in code
    private readonly emailConfig = {
        host: 'smtp.gmail.com',
        port: 587,
        user: 'noreply@polytrade.com', // Issue: Hardcoded
        password: 'temp_password_123', // Issue: Hardcoded password
        secure: false
    }

    private emailQueue: Array<{id: string, to: string, template: EmailTemplate, retries: number}> = []
    private isProcessing = false

    /**
     * Send email with template
     * Issue: No input sanitization, HTML injection
     */
    async sendEmail(to: string, template: EmailTemplate): Promise<boolean> {
        // Issue: No email validation
        if (!to) {
            throw new Error('Email address required')
        }

        // Issue: HTML injection in template variables
        let emailBody = template.body
        if (template.variables) {
            for (const [key, value] of Object.entries(template.variables)) {
                // Issue: No escaping - allows HTML injection
                emailBody = emailBody.replace(`{{${key}}}`, value)
            }
        }

        // Issue: Logging sensitive data
        console.log('Sending email:', { to, subject: template.subject, body: emailBody })

        try {
            // Mock email sending
            await this.simulateEmailSend(to, template.subject, emailBody)
            return true
        } catch (error) {
            // Issue: Not handling failures properly
            console.error('Email send failed:', error)
            return false
        }
    }

    /**
     * Bulk email sending
     * Issue: No rate limiting, can overwhelm SMTP server
     */
    async sendBulkEmails(recipients: string[], template: EmailTemplate): Promise<void> {
        // Issue: No batch size limit
        // Issue: No rate limiting
        const promises = recipients.map(async (email) => {
            try {
                await this.sendEmail(email, template)
            } catch (error) {
                // Issue: Individual failures not tracked
                console.log(`Failed to send to ${email}`)
            }
        })

        // Issue: All emails sent simultaneously - can overwhelm server
        await Promise.all(promises)
    }

    /**
     * Queue email for later sending
     * Issue: Memory-based queue without persistence
     */
    queueEmail(to: string, template: EmailTemplate): string {
        const emailId = Math.random().toString(36).substring(7) // Issue: Not unique enough
        
        // Issue: Queue stored in memory - lost on restart
        this.emailQueue.push({
            id: emailId,
            to,
            template,
            retries: 0
        })

        // Issue: No queue size limit - memory leak potential
        this.processQueue() // Issue: Called synchronously, blocks
        
        return emailId
    }

    /**
     * Process email queue
     * Issue: Race conditions and inefficient processing
     */
    private async processQueue(): Promise<void> {
        // Issue: No proper locking mechanism
        if (this.isProcessing) {
            return
        }

        this.isProcessing = true

        // Issue: Processing one by one instead of batching
        while (this.emailQueue.length > 0) {
            const email = this.emailQueue.shift()!
            
            try {
                await this.sendEmail(email.to, email.template)
            } catch (error) {
                email.retries++
                
                // Issue: No exponential backoff
                if (email.retries < 3) {
                    this.emailQueue.push(email) // Issue: Immediate retry
                }
            }
        }

        this.isProcessing = false
    }

    /**
     * Validate email template
     * Issue: Insufficient validation
     */
    validateTemplate(template: EmailTemplate): boolean {
        // Issue: Only basic validation
        if (!template.subject || !template.body) {
            return false
        }

        // Issue: No validation for malicious content
        // Issue: No validation for required variables
        // Issue: No size limits

        return true
    }

    /**
     * Get email statistics
     * Issue: No persistence, inaccurate metrics
     */
    private emailStats = {
        sent: 0,
        failed: 0,
        queued: 0
    }

    getEmailStats(): any {
        // Issue: Stats not persisted - reset on restart
        // Issue: Race conditions on stat updates
        return {
            ...this.emailStats,
            queueSize: this.emailQueue.length
        }
    }

    /**
     * Mock email sending simulation
     */
    private async simulateEmailSend(to: string, subject: string, body: string): Promise<void> {
        // Simulate network delay
        await new Promise(resolve => setTimeout(resolve, Math.random() * 1000))
        
        // Issue: Random failures not handled gracefully
        if (Math.random() < 0.1) { // 10% failure rate
            throw new Error('SMTP server connection failed')
        }

        // Issue: Stats update not atomic
        this.emailStats.sent++
    }

    /**
     * Email template management
     * Issue: Templates stored in memory without validation
     */
    private templates = new Map<string, EmailTemplate>()

    saveTemplate(name: string, template: EmailTemplate): void {
        // Issue: No validation before saving
        // Issue: No access control
        // Issue: Templates not persisted
        this.templates.set(name, template)
    }

    getTemplate(name: string): EmailTemplate | null {
        return this.templates.get(name) || null
    }
}