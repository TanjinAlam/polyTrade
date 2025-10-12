import { useState, useEffect, useMemo } from 'react'

interface ValidationRule {
    required?: boolean
    minLength?: number
    maxLength?: number
    pattern?: RegExp
    custom?: (value: any) => string | null
}

interface FormState {
    [key: string]: any
}

interface ValidationErrors {
    [key: string]: string[]
}

/**
 * Form validation hook with performance issues
 */
export const useFormValidation = (initialState: FormState, validationRules: Record<string, ValidationRule>) => {
    const [formData, setFormData] = useState(initialState)
    const [errors, setErrors] = useState<ValidationErrors>({})
    const [touched, setTouched] = useState<Record<string, boolean>>({})

    // Issue: Expensive validation runs on every render
    const validateField = (fieldName: string, value: any): string[] => {
        const rules = validationRules[fieldName]
        if (!rules) return []

        const fieldErrors: string[] = []

        // Issue: No memoization - runs every time
        if (rules.required && (!value || value.toString().trim() === '')) {
            fieldErrors.push(`${fieldName} is required`)
        }

        if (value && rules.minLength && value.toString().length < rules.minLength) {
            fieldErrors.push(`${fieldName} must be at least ${rules.minLength} characters`)
        }

        if (value && rules.maxLength && value.toString().length > rules.maxLength) {
            fieldErrors.push(`${fieldName} must be no more than ${rules.maxLength} characters`)
        }

        if (value && rules.pattern && !rules.pattern.test(value.toString())) {
            fieldErrors.push(`${fieldName} format is invalid`)
        }

        // Issue: Custom validation runs without memoization
        if (value && rules.custom) {
            const customError = rules.custom(value)
            if (customError) {
                fieldErrors.push(customError)
            }
        }

        return fieldErrors
    }

    // Issue: Validates all fields on every form data change
    useEffect(() => {
        const newErrors: ValidationErrors = {}
        
        // Issue: O(n) validation on every change
        for (const [fieldName, value] of Object.entries(formData)) {
            newErrors[fieldName] = validateField(fieldName, value)
        }
        
        setErrors(newErrors)
    }, [formData]) // Issue: Missing dependency on validationRules

    // Issue: Creating new functions on every render
    const handleChange = (fieldName: string, value: any) => {
        setFormData(prev => ({
            ...prev,
            [fieldName]: value
        }))

        // Issue: Immediate validation on every keystroke
        const fieldErrors = validateField(fieldName, value)
        setErrors(prev => ({
            ...prev,
            [fieldName]: fieldErrors
        }))
    }

    // Issue: New function created on every render
    const handleBlur = (fieldName: string) => {
        setTouched(prev => ({
            ...prev,
            [fieldName]: true
        }))

        // Issue: Re-validating field that was just validated in handleChange
        const fieldErrors = validateField(fieldName, formData[fieldName])
        setErrors(prev => ({
            ...prev,
            [fieldName]: fieldErrors
        }))
    }

    // Issue: Expensive calculation on every render
    const isValid = useMemo(() => {
        // Issue: Loops through all errors on every render
        return Object.values(errors).every(fieldErrors => fieldErrors.length === 0)
    }, [errors])

    // Issue: Another expensive calculation
    const touchedErrors = useMemo(() => {
        const result: ValidationErrors = {}
        for (const [fieldName, fieldErrors] of Object.entries(errors)) {
            if (touched[fieldName]) {
                result[fieldName] = fieldErrors
            }
        }
        return result
    }, [errors, touched])

    // Issue: New object created on every render
    const fieldHelpers = {}
    for (const fieldName of Object.keys(formData)) {
        fieldHelpers[fieldName] = {
            // Issue: New functions created for each field on every render
            onChange: (value: any) => handleChange(fieldName, value),
            onBlur: () => handleBlur(fieldName),
            error: touchedErrors[fieldName] || [],
            hasError: (touchedErrors[fieldName] || []).length > 0
        }
    }

    // Issue: Reset function recreated on every render
    const reset = () => {
        setFormData(initialState)
        setErrors({})
        setTouched({})
    }

    // Issue: Submit function recreated on every render
    const handleSubmit = (onSubmit: (data: FormState) => void) => {
        // Issue: Validates all fields again even if already validated
        const allErrors: ValidationErrors = {}
        for (const [fieldName, value] of Object.entries(formData)) {
            allErrors[fieldName] = validateField(fieldName, value)
        }

        setErrors(allErrors)
        
        // Mark all fields as touched
        const allTouched: Record<string, boolean> = {}
        for (const fieldName of Object.keys(formData)) {
            allTouched[fieldName] = true
        }
        setTouched(allTouched)

        // Issue: Recalculating validity instead of using existing calculation
        const hasErrors = Object.values(allErrors).some(fieldErrors => fieldErrors.length > 0)
        
        if (!hasErrors) {
            onSubmit(formData)
        }
    }

    return {
        formData,
        errors: touchedErrors,
        isValid,
        fieldHelpers,
        reset,
        handleSubmit,
        // Issue: Exposing internal functions that recreate on every render
        setFieldValue: handleChange,
        setFieldTouched: handleBlur
    }
}

/**
 * Async validation hook with race condition issues
 */
export const useAsyncValidation = (value: any, asyncValidator: (value: any) => Promise<string | null>) => {
    const [error, setError] = useState<string | null>(null)
    const [isValidating, setIsValidating] = useState(false)

    useEffect(() => {
        // Issue: No debouncing - validates on every change
        // Issue: Race condition - previous validation not cancelled
        
        setIsValidating(true)
        
        asyncValidator(value)
            .then(validationError => {
                // Issue: No check if this is the latest validation
                setError(validationError)
                setIsValidating(false)
            })
            .catch(err => {
                // Issue: Generic error handling
                setError('Validation failed')
                setIsValidating(false)
            })
    }, [value]) // Issue: Missing asyncValidator in dependencies

    return { error, isValidating }
}

/**
 * Form wizard hook with state management issues
 */
export const useFormWizard = (steps: string[]) => {
    const [currentStep, setCurrentStep] = useState(0)
    const [stepData, setStepData] = useState<Record<string, any>>({})
    const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set())

    // Issue: No validation before moving to next step
    const nextStep = () => {
        if (currentStep < steps.length - 1) {
            setCurrentStep(prev => prev + 1)
        }
    }

    // Issue: Allows going back without saving current step data
    const prevStep = () => {
        if (currentStep > 0) {
            setCurrentStep(prev => prev - 1)
        }
    }

    // Issue: No deep merging - overwrites nested objects
    const updateStepData = (step: number, data: any) => {
        setStepData(prev => ({
            ...prev,
            [step]: data
        }))
    }

    // Issue: No validation of step completion
    const markStepComplete = (step: number) => {
        setCompletedSteps(prev => new Set([...prev, step]))
    }

    // Issue: No validation that all required steps are complete
    const canFinish = completedSteps.size === steps.length

    // Issue: Doesn't validate data before finishing
    const finish = (onComplete: (data: Record<string, any>) => void) => {
        if (canFinish) {
            onComplete(stepData)
        }
    }

    return {
        currentStep,
        currentStepName: steps[currentStep],
        stepData: stepData[currentStep] || {},
        allStepData: stepData,
        isFirstStep: currentStep === 0,
        isLastStep: currentStep === steps.length - 1,
        completedSteps: Array.from(completedSteps),
        canFinish,
        nextStep,
        prevStep,
        updateStepData: (data: any) => updateStepData(currentStep, data),
        markStepComplete: () => markStepComplete(currentStep),
        goToStep: setCurrentStep, // Issue: No validation when jumping to step
        finish
    }
}