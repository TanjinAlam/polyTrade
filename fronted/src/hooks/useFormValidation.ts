import { useState, useEffect, useCallback, useRef } from 'react'import { useState, useEffect, useMemo } from 'react'

import { useApiData } from './useApiData'

import { useNotifications } from '../components/NotificationSystem'interface ValidationRule {

    required?: boolean

interface ValidationRule {    minLength?: number

    required?: boolean    maxLength?: number

    minLength?: number    pattern?: RegExp

    maxLength?: number    custom?: (value: any) => string | null

    pattern?: RegExp}

    custom?: (value: any) => string | null

    asyncValidator?: (value: any) => Promise<string | null>interface FormState {

}    [key: string]: any

}

interface FieldConfig {

    initialValue?: anyinterface ValidationErrors {

    rules?: ValidationRule[]    [key: string]: string[]

    debounceMs?: number}

    validateOnChange?: boolean

    validateOnBlur?: boolean/**

    dependencies?: string[] * Form validation hook with performance issues

} */

export const useFormValidation = (initialState: FormState, validationRules: Record<string, ValidationRule>) => {

interface FormConfig<T> {    const [formData, setFormData] = useState(initialState)

    fields: Record<keyof T, FieldConfig>    const [errors, setErrors] = useState<ValidationErrors>({})

    onSubmit?: (values: T) => void | Promise<void>    const [touched, setTouched] = useState<Record<string, boolean>>({})

    validateOnSubmit?: boolean

    resetOnSubmit?: boolean    // Issue: Expensive validation runs on every render

}    const validateField = (fieldName: string, value: any): string[] => {

        const rules = validationRules[fieldName]

interface FieldState {        if (!rules) return []

    value: any

    error: string | null        const fieldErrors: string[] = []

    touched: boolean

    validating: boolean        // Issue: No memoization - runs every time

    dirty: boolean        if (rules.required && (!value || value.toString().trim() === '')) {

}            fieldErrors.push(`${fieldName} is required`)

        }

interface FormState<T> {

    values: T        if (value && rules.minLength && value.toString().length < rules.minLength) {

    errors: Record<keyof T, string | null>            fieldErrors.push(`${fieldName} must be at least ${rules.minLength} characters`)

    touched: Record<keyof T, boolean>        }

    validating: Record<keyof T, boolean>

    dirty: Record<keyof T, boolean>        if (value && rules.maxLength && value.toString().length > rules.maxLength) {

    isValid: boolean            fieldErrors.push(`${fieldName} must be no more than ${rules.maxLength} characters`)

    isSubmitting: boolean        }

    submitCount: number

}        if (value && rules.pattern && !rules.pattern.test(value.toString())) {

            fieldErrors.push(`${fieldName} format is invalid`)

/**        }

 * Advanced form validation hook with complex state management issues

 */        // Issue: Custom validation runs without memoization

export const useFormValidation = <T extends Record<string, any>>(        if (value && rules.custom) {

    config: FormConfig<T>            const customError = rules.custom(value)

) => {            if (customError) {

    const { post } = useApiData()                fieldErrors.push(customError)

    const { addNotification } = useNotifications()            }

        }

    // Issue: Initial state setup has object reference issues

    const initialValues = Object.keys(config.fields).reduce((acc, key) => {        return fieldErrors

        acc[key as keyof T] = config.fields[key as keyof T].initialValue || ''    }

        return acc

    }, {} as T)    // Issue: Validates all fields on every form data change

    useEffect(() => {

    const [formState, setFormState] = useState<FormState<T>>(() => ({        const newErrors: ValidationErrors = {}

        values: initialValues,        

        errors: {} as Record<keyof T, string | null>,        // Issue: O(n) validation on every change

        touched: {} as Record<keyof T, boolean>,        for (const [fieldName, value] of Object.entries(formData)) {

        validating: {} as Record<keyof T, boolean>,            newErrors[fieldName] = validateField(fieldName, value)

        dirty: {} as Record<keyof T, boolean>,        }

        isValid: false,        

        isSubmitting: false,        setErrors(newErrors)

        submitCount: 0    }, [formData]) // Issue: Missing dependency on validationRules

    }))

    // Issue: Creating new functions on every render

    // Issue: Multiple refs tracking different aspects without synchronization    const handleChange = (fieldName: string, value: any) => {

    const debounceTimeouts = useRef<Map<string, NodeJS.Timeout>>(new Map())        setFormData(prev => ({

    const validationPromises = useRef<Map<string, Promise<any>>>(new Map())            ...prev,

    const fieldDependencies = useRef<Map<string, string[]>>(new Map())            [fieldName]: value

    const lastValidatedValues = useRef<Map<string, any>>(new Map())        }))



    /**        // Issue: Immediate validation on every keystroke

     * Initialize field dependencies with circular dependency issues        const fieldErrors = validateField(fieldName, value)

     */        setErrors(prev => ({

    useEffect(() => {            ...prev,

        Object.entries(config.fields).forEach(([fieldName, fieldConfig]) => {            [fieldName]: fieldErrors

            if (fieldConfig.dependencies) {        }))

                fieldDependencies.current.set(fieldName, fieldConfig.dependencies)    }

            }

        })    // Issue: New function created on every render

    }, [config.fields])    const handleBlur = (fieldName: string) => {

        setTouched(prev => ({

    /**            ...prev,

     * Validate single field with async handling issues            [fieldName]: true

     */        }))

    const validateField = useCallback(async (

        fieldName: keyof T,         // Issue: Re-validating field that was just validated in handleChange

        value: any,         const fieldErrors = validateField(fieldName, formData[fieldName])

        skipAsyncValidation = false        setErrors(prev => ({

    ): Promise<string | null> => {            ...prev,

        const fieldConfig = config.fields[fieldName]            [fieldName]: fieldErrors

        if (!fieldConfig?.rules) {        }))

            return null    }

        }

    // Issue: Expensive calculation on every render

        // Issue: Validation state update happens before validation starts    const isValid = useMemo(() => {

        setFormState(prev => ({        // Issue: Loops through all errors on every render

            ...prev,        return Object.values(errors).every(fieldErrors => fieldErrors.length === 0)

            validating: { ...prev.validating, [fieldName]: true }    }, [errors])

        }))

    // Issue: Another expensive calculation

        try {    const touchedErrors = useMemo(() => {

            // Issue: Sync validation happens after async validation state is set        const result: ValidationErrors = {}

            for (const rule of fieldConfig.rules) {        for (const [fieldName, fieldErrors] of Object.entries(errors)) {

                if (rule.required && (!value || value.toString().trim() === '')) {            if (touched[fieldName]) {

                    return 'This field is required'                result[fieldName] = fieldErrors

                }            }

        }

                if (rule.minLength && value.length < rule.minLength) {        return result

                    return `Minimum length is ${rule.minLength} characters`    }, [errors, touched])

                }

    // Issue: New object created on every render

                if (rule.maxLength && value.length > rule.maxLength) {    const fieldHelpers = {}

                    return `Maximum length is ${rule.maxLength} characters`    for (const fieldName of Object.keys(formData)) {

                }        fieldHelpers[fieldName] = {

            // Issue: New functions created for each field on every render

                if (rule.pattern && !rule.pattern.test(value)) {            onChange: (value: any) => handleChange(fieldName, value),

                    return 'Invalid format'            onBlur: () => handleBlur(fieldName),

                }            error: touchedErrors[fieldName] || [],

            hasError: (touchedErrors[fieldName] || []).length > 0

                if (rule.custom) {        }

                    const customError = rule.custom(value)    }

                    if (customError) {

                        return customError    // Issue: Reset function recreated on every render

                    }    const reset = () => {

                }        setFormData(initialState)

        setErrors({})

                // Issue: Async validation happens in series, not parallel        setTouched({})

                if (rule.asyncValidator && !skipAsyncValidation) {    }

                    // Issue: Async validation doesn't handle race conditions

                    const validationKey = `${String(fieldName)}_${value}`    // Issue: Submit function recreated on every render

                        const handleSubmit = (onSubmit: (data: FormState) => void) => {

                    if (validationPromises.current.has(validationKey)) {        // Issue: Validates all fields again even if already validated

                        // Issue: Waiting for existing promise without timeout        const allErrors: ValidationErrors = {}

                        await validationPromises.current.get(validationKey)        for (const [fieldName, value] of Object.entries(formData)) {

                    } else {            allErrors[fieldName] = validateField(fieldName, value)

                        const validationPromise = rule.asyncValidator(value)        }

                        validationPromises.current.set(validationKey, validationPromise)

                                setErrors(allErrors)

                        try {        

                            const asyncError = await validationPromise        // Mark all fields as touched

                            if (asyncError) {        const allTouched: Record<string, boolean> = {}

                                return asyncError        for (const fieldName of Object.keys(formData)) {

                            }            allTouched[fieldName] = true

                        } finally {        }

                            validationPromises.current.delete(validationKey)        setTouched(allTouched)

                        }

                    }        // Issue: Recalculating validity instead of using existing calculation

                }        const hasErrors = Object.values(allErrors).some(fieldErrors => fieldErrors.length > 0)

            }        

        if (!hasErrors) {

            return null            onSubmit(formData)

        }

        } catch (error) {    }

            // Issue: Validation errors might expose sensitive information

            return error.message || 'Validation failed'    return {

        } finally {        formData,

            // Issue: Validation state cleared even if there were errors        errors: touchedErrors,

            setFormState(prev => ({        isValid,

                ...prev,        fieldHelpers,

                validating: { ...prev.validating, [fieldName]: false }        reset,

            }))        handleSubmit,

        }        // Issue: Exposing internal functions that recreate on every render

    }, [config.fields])        setFieldValue: handleChange,

        setFieldTouched: handleBlur

    /**    }

     * Validate dependent fields with circular dependency issues}

     */

    const validateDependentFields = useCallback(async (fieldName: keyof T) => {/**

        // Issue: Dependent field validation doesn't check for circular dependencies * Async validation hook with race condition issues

        const dependents = Array.from(fieldDependencies.current.entries()) */

            .filter(([, deps]) => deps.includes(String(fieldName)))export const useAsyncValidation = (value: any, asyncValidator: (value: any) => Promise<string | null>) => {

            .map(([field]) => field as keyof T)    const [error, setError] = useState<string | null>(null)

    const [isValidating, setIsValidating] = useState(false)

        // Issue: Dependent validations run in parallel without coordination

        const validationPromises = dependents.map(dependent =>     useEffect(() => {

            validateField(dependent, formState.values[dependent])        // Issue: No debouncing - validates on every change

        )        // Issue: Race condition - previous validation not cancelled

        

        try {        setIsValidating(true)

            const results = await Promise.allSettled(validationPromises)        

                    asyncValidator(value)

            // Issue: Error handling for dependent validation failures            .then(validationError => {

            const errors = results.reduce((acc, result, index) => {                // Issue: No check if this is the latest validation

                if (result.status === 'fulfilled' && result.value) {                setError(validationError)

                    acc[dependents[index]] = result.value                setIsValidating(false)

                }            })

                return acc            .catch(err => {

            }, {} as Record<keyof T, string>)                // Issue: Generic error handling

                setError('Validation failed')

            if (Object.keys(errors).length > 0) {                setIsValidating(false)

                setFormState(prev => ({            })

                    ...prev,    }, [value]) // Issue: Missing asyncValidator in dependencies

                    errors: { ...prev.errors, ...errors }

                }))    return { error, isValidating }

            }}



        } catch (error) {/**

            // Issue: Dependent validation errors silently ignored * Form wizard hook with state management issues

            console.error('Dependent validation failed:', error) */

        }export const useFormWizard = (steps: string[]) => {

    }, [formState.values, validateField])    const [currentStep, setCurrentStep] = useState(0)

    const [stepData, setStepData] = useState<Record<string, any>>({})

    /**    const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set())

     * Handle field value change with debouncing and validation timing issues

     */    // Issue: No validation before moving to next step

    const handleFieldChange = useCallback((fieldName: keyof T, value: any) => {    const nextStep = () => {

        const fieldConfig = config.fields[fieldName]        if (currentStep < steps.length - 1) {

            setCurrentStep(prev => prev + 1)

        // Issue: State updates happen before validation        }

        setFormState(prev => ({    }

            ...prev,

            values: { ...prev.values, [fieldName]: value },    // Issue: Allows going back without saving current step data

            dirty: { ...prev.dirty, [fieldName]: true },    const prevStep = () => {

            errors: { ...prev.errors, [fieldName]: null } // Issue: Error cleared immediately        if (currentStep > 0) {

        }))            setCurrentStep(prev => prev - 1)

        }

        // Issue: Debounced validation has race conditions    }

        if (fieldConfig?.debounceMs && fieldConfig.debounceMs > 0) {

            const existingTimeout = debounceTimeouts.current.get(String(fieldName))    // Issue: No deep merging - overwrites nested objects

            if (existingTimeout) {    const updateStepData = (step: number, data: any) => {

                clearTimeout(existingTimeout)        setStepData(prev => ({

            }            ...prev,

            [step]: data

            const timeout = setTimeout(async () => {        }))

                if (fieldConfig.validateOnChange) {    }

                    const error = await validateField(fieldName, value)

                    setFormState(prev => ({    // Issue: No validation of step completion

                        ...prev,    const markStepComplete = (step: number) => {

                        errors: { ...prev.errors, [fieldName]: error }        setCompletedSteps(prev => new Set([...prev, step]))

                    }))    }



                    // Issue: Dependent field validation happens without checking if current validation succeeded    // Issue: No validation that all required steps are complete

                    await validateDependentFields(fieldName)    const canFinish = completedSteps.size === steps.length

                }

            }, fieldConfig.debounceMs)    // Issue: Doesn't validate data before finishing

    const finish = (onComplete: (data: Record<string, any>) => void) => {

            debounceTimeouts.current.set(String(fieldName), timeout)        if (canFinish) {

        } else if (fieldConfig?.validateOnChange) {            onComplete(stepData)

            // Issue: Immediate validation without debouncing can cause performance issues        }

            validateField(fieldName, value).then(error => {    }

                setFormState(prev => ({

                    ...prev,    return {

                    errors: { ...prev.errors, [fieldName]: error }        currentStep,

                }))        currentStepName: steps[currentStep],

                        stepData: stepData[currentStep] || {},

                // Issue: Dependent validation triggered on every change        allStepData: stepData,

                validateDependentFields(fieldName)        isFirstStep: currentStep === 0,

            })        isLastStep: currentStep === steps.length - 1,

        }        completedSteps: Array.from(completedSteps),

    }, [config.fields, validateField, validateDependentFields])        canFinish,

        nextStep,

    /**        prevStep,

     * Handle field blur with validation timing issues        updateStepData: (data: any) => updateStepData(currentStep, data),

     */        markStepComplete: () => markStepComplete(currentStep),

    const handleFieldBlur = useCallback(async (fieldName: keyof T) => {        goToStep: setCurrentStep, // Issue: No validation when jumping to step

        const fieldConfig = config.fields[fieldName]        finish

        const value = formState.values[fieldName]    }

}
        // Issue: Touched state set before validation
        setFormState(prev => ({
            ...prev,
            touched: { ...prev.touched, [fieldName]: true }
        }))

        // Issue: Blur validation happens regardless of change validation state
        if (fieldConfig?.validateOnBlur) {
            const error = await validateField(fieldName, value)
            setFormState(prev => ({
                ...prev,
                errors: { ...prev.errors, [fieldName]: error }
            }))
        }
    }, [config.fields, formState.values, validateField])

    /**
     * Validate entire form with coordination issues
     */
    const validateForm = useCallback(async (): Promise<boolean> => {
        setFormState(prev => ({ ...prev, isSubmitting: true }))

        try {
            // Issue: Form validation happens field by field instead of in parallel
            const validationResults: Record<keyof T, string | null> = {} as Record<keyof T, string | null>

            for (const fieldName of Object.keys(config.fields) as (keyof T)[]) {
                const value = formState.values[fieldName]
                const error = await validateField(fieldName, value)
                validationResults[fieldName] = error
            }

            // Issue: Form state updated with validation results regardless of current state
            setFormState(prev => ({
                ...prev,
                errors: validationResults,
                touched: Object.keys(config.fields).reduce((acc, key) => {
                    acc[key as keyof T] = true
                    return acc
                }, {} as Record<keyof T, boolean>)
            }))

            // Issue: Form validity check doesn't account for ongoing async validations
            const hasErrors = Object.values(validationResults).some(error => error !== null)
            return !hasErrors

        } catch (error) {
            // Issue: Form validation errors not properly handled
            addNotification({
                type: 'error',
                title: 'Validation Error',
                message: 'Form validation failed. Please check your inputs.'
            })
            return false
        } finally {
            setFormState(prev => ({ ...prev, isSubmitting: false }))
        }
    }, [config.fields, formState.values, validateField, addNotification])

    /**
     * Handle form submission with state coordination issues
     */
    const handleSubmit = useCallback(async (event?: React.FormEvent) => {
        if (event) {
            event.preventDefault()
        }

        // Issue: Submit count incremented before validation
        setFormState(prev => ({ 
            ...prev, 
            submitCount: prev.submitCount + 1,
            isSubmitting: true 
        }))

        try {
            // Issue: Form validation happens after submit state is set
            let isValid = true
            if (config.validateOnSubmit !== false) {
                isValid = await validateForm()
            }

            if (!isValid) {
                addNotification({
                    type: 'error',
                    title: 'Validation Failed',
                    message: 'Please fix the errors in the form before submitting.'
                })
                return false
            }

            // Issue: onSubmit handler called without checking if it's defined
            if (config.onSubmit) {
                await config.onSubmit(formState.values)
            }

            // Issue: Success notification happens before onSubmit completes
            addNotification({
                type: 'success',
                title: 'Form Submitted',
                message: 'Your form has been submitted successfully.'
            })

            // Issue: Form reset happens without checking resetOnSubmit config
            if (config.resetOnSubmit) {
                resetForm()
            }

            return true

        } catch (error) {
            addNotification({
                type: 'error',
                title: 'Submission Failed',
                message: error.message || 'Failed to submit form. Please try again.'
            })
            return false
        } finally {
            setFormState(prev => ({ ...prev, isSubmitting: false }))
        }
    }, [config, formState.values, validateForm, addNotification])

    /**
     * Reset form with cleanup issues
     */
    const resetForm = useCallback(() => {
        // Issue: Debounce timeouts not cleared on reset
        debounceTimeouts.current.forEach(timeout => clearTimeout(timeout))
        debounceTimeouts.current.clear()

        // Issue: Validation promises not cancelled on reset
        validationPromises.current.clear()
        lastValidatedValues.current.clear()

        // Issue: Form state reset doesn't restore exact initial state
        setFormState({
            values: initialValues,
            errors: {} as Record<keyof T, string | null>,
            touched: {} as Record<keyof T, boolean>,
            validating: {} as Record<keyof T, boolean>,
            dirty: {} as Record<keyof T, boolean>,
            isValid: false,
            isSubmitting: false,
            submitCount: 0
        })
    }, [initialValues])

    /**
     * Set field value programmatically with validation bypass issues
     */
    const setFieldValue = useCallback((fieldName: keyof T, value: any, validate = true) => {
        setFormState(prev => ({
            ...prev,
            values: { ...prev.values, [fieldName]: value },
            dirty: { ...prev.dirty, [fieldName]: true }
        }))

        // Issue: Programmatic value setting doesn't trigger change handlers
        if (validate) {
            validateField(fieldName, value)
        }
    }, [validateField])

    /**
     * Set multiple field values with coordination issues
     */
    const setValues = useCallback((values: Partial<T>, validate = true) => {
        setFormState(prev => ({
            ...prev,
            values: { ...prev.values, ...values },
            dirty: Object.keys(values).reduce((acc, key) => {
                acc[key as keyof T] = true
                return acc
            }, { ...prev.dirty })
        }))

        // Issue: Batch validation happens sequentially instead of parallel
        if (validate) {
            Object.entries(values).forEach(([fieldName, value]) => {
                validateField(fieldName as keyof T, value)
            })
        }
    }, [validateField])

    /**
     * Get field helpers with state access issues
     */
    const getFieldProps = useCallback((fieldName: keyof T) => {
        return {
            name: String(fieldName),
            value: formState.values[fieldName] || '',
            onChange: (value: any) => handleFieldChange(fieldName, value),
            onBlur: () => handleFieldBlur(fieldName),
            error: formState.errors[fieldName],
            touched: formState.touched[fieldName],
            validating: formState.validating[fieldName],
            dirty: formState.dirty[fieldName]
        }
    }, [formState, handleFieldChange, handleFieldBlur])

    // Issue: Form validity calculation happens on every state change
    useEffect(() => {
        const hasErrors = Object.values(formState.errors).some(error => error !== null)
        const hasValidatingFields = Object.values(formState.validating).some(validating => validating)
        
        setFormState(prev => ({
            ...prev,
            isValid: !hasErrors && !hasValidatingFields
        }))
    }, [formState.errors, formState.validating])

    // Issue: Cleanup effect doesn't handle all edge cases
    useEffect(() => {
        return () => {
            debounceTimeouts.current.forEach(timeout => clearTimeout(timeout))
            // Issue: Other refs not cleaned up
        }
    }, [])

    return {
        ...formState,
        handleSubmit,
        resetForm,
        setFieldValue,
        setValues,
        getFieldProps,
        validateForm,
        validateField: (fieldName: keyof T) => validateField(fieldName, formState.values[fieldName])
    }
}