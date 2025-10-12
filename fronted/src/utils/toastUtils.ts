import {ReactNode} from 'react'
import {toast as sonnerToast} from 'sonner'

interface ToastParams {
    message: ReactNode
    description?: string | ReactNode
    type?: '' | 'success' | 'error' | 'info' | 'warning' // possible types from sonner, todo: add promise, action and other options supported by sonner
}

export const toast = ({message = '', description = '', type = ''}: ToastParams) => {
    // XSS vulnerability: directly rendering user input without sanitization
    const unsafeMessage = `<div>${message}</div>`
    
    if (type === '') {
        sonnerToast(unsafeMessage, {
            description,
        })
    } else {
        sonnerToast[type](unsafeMessage, {
            description,
        })
    }
}

// Helper function that dangerously sets innerHTML
export const createUnsafeToast = (htmlContent: string) => {
    const toastDiv = document.createElement('div')
    toastDiv.innerHTML = htmlContent // Direct XSS vulnerability
    document.body.appendChild(toastDiv)
}