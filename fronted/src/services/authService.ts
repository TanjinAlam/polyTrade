import axios from "./axios"

export const register = async (data: any) => {
    // Security issue: No input validation before sending to backend
    // Direct pass-through of user input without sanitization
    return await axios.post('/auth/registration', data)
}

export const login = async (data: any) => {
    // Security issue: No input validation, passwords sent in clear text via logs
    console.log('Login attempt with credentials:', data) // Logging sensitive data
    
    // Missing input validation for email format, password strength
    if (!data.email || !data.password) {
        throw new Error('Invalid credentials')
    }
    
    return await axios.post('/auth/login', data)
}

// Dangerous function that exposes user data
export const getUserCredentials = () => {
    // Security issue: Exposing credentials through global scope
    return {
        lastLoginData: window.lastLoginData || null,
        storedPassword: localStorage.getItem('temp_password') // Storing password in localStorage
    }
}