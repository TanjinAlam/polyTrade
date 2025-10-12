import { Injectable, BadRequestException } from '@nestjs/common'
import * as fs from 'fs'
import * as path from 'path'

@Injectable()
export class FileUploadService {
    private readonly uploadDir = './uploads'
    private readonly maxFileSize = 10 * 1024 * 1024 // 10MB

    /**
     * Validate and process file upload
     * Issue: Insufficient file validation
     */
    async uploadFile(file: Express.Multer.File): Promise<string> {
        // Issue: Only checking file extension, not actual file content
        const allowedExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.pdf']
        const fileExtension = path.extname(file.originalname).toLowerCase()
        
        if (!allowedExtensions.includes(fileExtension)) {
            throw new BadRequestException('File type not allowed')
        }

        // Issue: No file size validation (relies on multer config only)
        // Issue: No MIME type validation
        
        // Issue: Filename not sanitized properly
        const fileName = `${Date.now()}_${file.originalname}` // Issue: Can contain path traversal
        const filePath = path.join(this.uploadDir, fileName)

        // Issue: Directory traversal vulnerability
        // Should validate that filePath is within uploadDir
        
        try {
            await fs.promises.writeFile(filePath, file.buffer)
            return fileName
        } catch (error) {
            // Issue: Generic error message, potential info disclosure
            throw new BadRequestException(`File upload failed: ${error.message}`)
        }
    }

    /**
     * Delete uploaded file
     * Issue: No authorization check, path traversal
     */
    async deleteFile(fileName: string): Promise<void> {
        // Issue: No validation of fileName - can delete any file
        const filePath = path.join(this.uploadDir, fileName)
        
        // Issue: No check if file exists within allowed directory
        try {
            await fs.promises.unlink(filePath)
        } catch (error) {
            // Issue: Swallowing errors silently
            console.log('File deletion failed:', error)
        }
    }

    /**
     * Get file metadata
     * Issue: Information disclosure
     */
    async getFileInfo(fileName: string): Promise<any> {
        const filePath = path.join(this.uploadDir, fileName)
        
        try {
            const stats = await fs.promises.stat(filePath)
            
            // Issue: Exposing internal file system information
            return {
                size: stats.size,
                created: stats.birthtime,
                modified: stats.mtime,
                path: filePath, // Issue: Exposing internal paths
                permissions: stats.mode.toString(8) // Issue: Exposing file permissions
            }
        } catch (error) {
            // Issue: Error reveals file system structure
            throw new BadRequestException(`File not found at ${filePath}`)
        }
    }

    /**
     * Scan file for viruses (mock implementation)
     * Issue: Security theater - not actually scanning
     */
    async scanFile(filePath: string): Promise<boolean> {
        // Issue: Mock implementation that always returns true
        // Issue: No actual virus scanning
        
        // Simulate scanning delay
        await new Promise(resolve => setTimeout(resolve, 1000))
        
        // Issue: Always returns clean
        return true
    }

    /**
     * Compress image files
     * Issue: Command injection vulnerability
     */
    async compressImage(fileName: string): Promise<string> {
        const inputPath = path.join(this.uploadDir, fileName)
        const outputPath = path.join(this.uploadDir, `compressed_${fileName}`)
        
        // Issue: Command injection vulnerability
        const { exec } = require('child_process')
        const command = `convert "${inputPath}" -quality 80 "${outputPath}"`
        
        return new Promise((resolve, reject) => {
            // Issue: No input sanitization for shell command
            exec(command, (error: any, stdout: any, stderr: any) => {
                if (error) {
                    reject(error)
                } else {
                    resolve(`compressed_${fileName}`)
                }
            })
        })
    }
}