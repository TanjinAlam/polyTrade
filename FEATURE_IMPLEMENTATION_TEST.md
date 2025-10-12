# Code Review Test - Feature Implementation Issues for Senior Software Engineer

This document outlines intentional implementation issues introduced into new utility functions and features in the polyTrade project to test a senior software engineer's code review skills.

## Backend Implementation Issues (5 Services)

### 1. **Password Reset Utility - Security Vulnerabilities**

**File:** `backend/src/utils/password-reset.util.ts`

**Issues:**

- **Line 14-16:** Weak token generation using `Math.random()` instead of cryptographically secure methods
- **Line 15:** Predictable token format exposing email and timestamp
- **Line 27-30:** No timing attack protection in token validation
- **Line 48:** Weak password generation with insufficient complexity
- **Line 59:** Memory-based token storage without cleanup (memory leak)
- **Line 66:** No rate limiting for token generation

**Severity:** Critical - Multiple security vulnerabilities

### 2. **File Upload Service - Path Traversal & Command Injection**

**File:** `backend/src/services/file-upload.service.ts`

**Issues:**

- **Line 18-20:** File validation only checks extension, not content type
- **Line 27:** Filename not sanitized - path traversal vulnerability
- **Line 34:** No validation that file path is within upload directory
- **Line 51:** No authorization check for file deletion
- **Line 69-72:** Information disclosure through error messages and file metadata
- **Line 106-115:** Command injection vulnerability in image compression

**Severity:** Blocker - Critical security vulnerabilities

### 3. **Cache Service - Race Conditions & Performance Issues**

**File:** `backend/src/services/cache.service.ts`

**Issues:**

- **Line 23-32:** Race conditions in cache set operations
- **Line 40-48:** Check-then-act race condition in cache get
- **Line 57-65:** Multiple concurrent refresh calls without locking
- **Line 77-81:** Non-atomic bulk operations with partial failure risk
- **Line 88-98:** Modifying map during iteration
- **Line 136-147:** No concurrency limits in cache warming

**Severity:** Major - Data consistency and performance issues

### 4. **Email Service - Configuration Exposure & Rate Limiting**

**File:** `backend/src/services/email.service.ts`

**Issues:**

- **Line 11-16:** Hardcoded credentials in source code
- **Line 29-33:** HTML injection vulnerability in template processing
- **Line 35:** Logging sensitive email content
- **Line 50-59:** No rate limiting for bulk emails
- **Line 70:** Memory-based queue without persistence
- **Line 103-112:** Race conditions in queue processing
- **Line 198:** Templates stored without validation or access control

**Severity:** Critical - Security and reliability issues

### 5. **Analytics Service - Performance & Memory Issues**

**File:** `backend/src/services/analytics.service.ts`

**Issues:**

- **Line 18-19:** All data stored in memory - not scalable
- **Line 35-43:** Array grows indefinitely without proper cleanup
- **Line 58-64:** O(n) linear scan for queries
- **Line 75-81:** O(n²) complexity in event counting
- **Line 141-152:** Memory intensive processing without limits
- **Line 182-192:** Large CSV generation in memory
- **Line 212-218:** Expensive O(n) calculations on every call

**Severity:** Major - Performance and scalability issues

## Frontend Implementation Issues (5 Components)

### 1. **Form Validation Hook - Performance & Memory Leaks**

**File:** `fronted/src/hooks/useFormValidation.ts`

**Issues:**

- **Line 32-56:** Expensive validation runs on every render without memoization
- **Line 59-66:** Validates all fields on every form data change
- **Line 73-85:** New functions created on every render
- **Line 119-130:** New object and functions created for each field on every render
- **Line 169-176:** Race conditions in async validation without cancellation
- **Line 196-206:** Form wizard state management without validation

**Severity:** Major - Performance issues and memory leaks

### 2. **Data Fetching Hook - Memory Leaks & Race Conditions**

**File:** `fronted/src/hooks/useApi.ts`

**Issues:**

- **Line 30:** Request cache grows without bounds or expiry
- **Line 35-37:** Abort controllers not properly cleaned up
- **Line 78-84:** Retry timeouts not cleared on unmount
- **Line 99-103:** Incomplete cleanup in useEffect
- **Line 135-142:** No throttling on scroll events
- **Line 152-155:** Event listeners not properly removed
- **Line 205-212:** WebSocket reconnection without backoff strategy

**Severity:** Major - Memory leaks and race conditions

### 3. **State Management Utilities - SSR & Timing Issues**

**File:** `fronted/src/hooks/useStateUtils.ts`

**Issues:**

- **Line 8-14:** SSR issues with localStorage access
- **Line 18-25:** setValue function recreated on every render
- **Line 29-37:** Storage event listeners not cleaned up
- **Line 70-73:** Timeout cleanup doesn't handle component unmount
- **Line 105-113:** Race conditions in async state management
- **Line 185-189:** Toggle and array methods recreated on every render
- **Line 253-261:** Counter operations without bounds checking

**Severity:** Minor - Mostly performance and edge case issues

### 4. **Notification System - XSS Vulnerabilities**

**File:** `fronted/src/components/NotificationSystem.tsx`

**Issues:**

- **Line 32:** No limit on notifications - memory growth
- **Line 44-49:** Multiple timers without cleanup causing memory leaks
- **Line 147-148:** Direct HTML rendering with `dangerouslySetInnerHTML`
- **Line 152-154:** Another XSS vulnerability in message rendering
- **Line 111-114:** Animation timeout without cleanup
- **Line 247-266:** Utility functions incorrectly use hooks

**Severity:** Critical - XSS vulnerabilities and memory leaks

### 5. **Performance Monitor - Data Exposure & Memory Issues**

**File:** `fronted/src/utils/performanceMonitor.ts`

**Issues:**

- **Line 20-24:** Singleton without proper cleanup mechanism
- **Line 45-47:** Logging potentially sensitive metadata
- **Line 68-72:** Metrics array grows indefinitely
- **Line 82-90:** Exposing detailed system memory information
- **Line 101-108:** Exporting sensitive data (URLs, user agent, etc.)
- **Line 136-147:** Expensive O(n) calculations on large datasets
- **Line 188-193:** Performance observers never disconnected
- **Line 202-211:** Recording user interactions without consent

**Severity:** Critical - Data exposure and privacy violations

## Testing Methodology

### Backend Service Review Focus:

1. **Security Vulnerabilities:** Look for hardcoded credentials, injection attacks, path traversal
2. **Race Conditions:** Check for non-atomic operations and concurrent access issues
3. **Memory Management:** Look for unbounded data growth and missing cleanup
4. **Input Validation:** Check for missing sanitization and validation
5. **Performance:** Look for O(n²) algorithms and inefficient data structures

### Frontend Hook/Component Review Focus:

1. **XSS Vulnerabilities:** Check for unsafe HTML rendering and input handling
2. **Memory Leaks:** Look for missing useEffect cleanup and unbounded data growth
3. **Performance:** Check for unnecessary re-renders and expensive calculations
4. **React Best Practices:** Look for missing dependencies and improper hook usage
5. **Privacy/Security:** Check for data exposure and improper storage

## Evaluation Criteria

**Senior Level Expectations:**

- Should identify at least 35/50 individual issues across all files
- Should correctly categorize security vs performance vs code quality issues
- Should provide specific, actionable fix suggestions
- Should understand the broader architectural implications
- Should prioritize issues by severity and business impact

**Time Allocation:**

- Backend Services Review: 90-120 minutes
- Frontend Components Review: 90-120 minutes
- Total: 180-240 minutes

## Issue Summary by Category

| Category                 | Backend Count | Frontend Count | Total   |
| ------------------------ | ------------- | -------------- | ------- |
| Security Vulnerabilities | 15            | 8              | 23      |
| Memory Leaks             | 8             | 12             | 20      |
| Performance Issues       | 12            | 15             | 27      |
| Race Conditions          | 8             | 6              | 14      |
| Code Quality             | 7             | 9              | 16      |
| **Total Issues**         | **50**        | **50**         | **100** |

## Key Learning Areas Tested

1. **Security Awareness**: Injection attacks, XSS, data exposure, weak crypto
2. **Concurrency Control**: Race conditions, atomic operations, locking
3. **Memory Management**: Cleanup, unbounded growth, resource leaks
4. **Performance Optimization**: Algorithm complexity, caching, rendering
5. **React Expertise**: Hooks, lifecycle, re-renders, SSR considerations
6. **System Design**: Scalability, reliability, maintainability

This comprehensive test evaluates both technical depth and breadth expected from a senior software engineer, covering security, performance, and architectural understanding across full-stack development.
