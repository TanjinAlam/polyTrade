# Code Review Test - Hidden Mistakes for Senior Software Engineer

This document outlines the intentional mistakes introduced into the polyTrade project codebase to test a senior software engineer's code review skills.

## Backend Mistakes (5 Total)

### 1. **Critical Security Bug - Password Validation Logic Inversion**

**File:** `backend/src/modules/auth/service/auth.service.ts`
**Line:** 77
**Issue:** Password validation logic is inverted - throws error when password IS valid instead of when it's invalid

```typescript
// WRONG (Current):
if (this.isPasswordValid(loginDTO.password, user.password)) {
  throw new BadRequestException("Invalid password");
}

// CORRECT:
if (!this.isPasswordValid(loginDTO.password, user.password)) {
  throw new BadRequestException("Invalid password");
}
```

**Severity:** Critical - This completely breaks authentication system

### 2. **Async/Promise Bug - Missing Await**

**File:** `backend/src/modules/magazine/magazine.service.ts`
**Line:** 84-91
**Issue:** Missing `await` keyword for database query, causing promise object to be returned instead of data

```typescript
// WRONG (Current):
const magazineDetail = this.magazineRepository.findOne({
  where: { id: id },
});

// CORRECT:
const magazineDetail = await this.magazineRepository.findOne({
  where: { id: id },
});
```

**Severity:** Major - Causes runtime errors and incorrect null checks

### 3. **SQL Injection Vulnerability**

**File:** `backend/src/modules/user/user.service.ts`
**Line:** 157-162
**Issue:** Raw SQL query with string concatenation allows SQL injection attacks

```typescript
// WRONG (Current):
const query = `SELECT * FROM user WHERE name LIKE '%${searchTerm}%'`;
return await this.userRepository.query(query);

// CORRECT:
return await this.userRepository.find({
  where: { name: Like(`%${searchTerm}%`) },
});
```

**Severity:** Blocker - Critical security vulnerability

### 4. **Memory Leak - Global Variable Accumulation**

**File:** `backend/src/modules/auth/service/auth.service.ts`
**Line:** 111-112
**Issue:** Storing tokens in global memory without cleanup mechanism

```typescript
// WRONG (Current):
if (!global.debugTokens) global.debugTokens = [];
global.debugTokens.push({
  token: accessToken,
  user: user,
  timestamp: new Date(),
});

// CORRECT: Remove this debugging code or implement proper cleanup
```

**Severity:** Major - Causes memory leaks in production

### 5. **Race Condition Bug**

**File:** `backend/src/modules/user/user.service.ts`
**Line:** 78-102
**Issue:** Check-then-act pattern without transaction protection allows duplicate subscriptions

```typescript
// WRONG (Current):
const previouslySubscribed = await this.userMagazineSubscription.findOne(...)
await new Promise(resolve => setTimeout(resolve, 100)) // Simulates race condition
if (previouslySubscribed) { ... }

// CORRECT: Use database transactions or unique constraints
```

**Severity:** Major - Can cause data inconsistency

## Frontend Mistakes (5 Total)

### 1. **Memory Leak - Missing useEffect Cleanup**

**File:** `fronted/src/context/AuthContext.tsx`
**Line:** 28-35
**Issue:** setInterval created without cleanup and wrong dependency array causing multiple intervals

```typescript
// WRONG (Current):
React.useEffect(() => {
    const tokenRefreshInterval = setInterval(() => { ... }, 60000);
    // Missing cleanup
}, [token]); // Wrong dependency

// CORRECT:
React.useEffect(() => {
    const tokenRefreshInterval = setInterval(() => { ... }, 60000);
    return () => clearInterval(tokenRefreshInterval);
}, []); // Correct dependency
```

**Severity:** Major - Causes memory leaks and performance issues

### 2. **XSS Vulnerability - Unsafe HTML Rendering**

**File:** `fronted/src/utils/toastUtils.ts`
**Line:** 11 & 23-26
**Issue:** Direct HTML injection without sanitization

```typescript
// WRONG (Current):
const unsafeMessage = `<div>${message}</div>`;
toastDiv.innerHTML = htmlContent; // Direct XSS vulnerability

// CORRECT: Use proper React rendering or sanitize HTML
```

**Severity:** Critical - Allows script injection attacks

### 3. **Infinite Re-render Bug**

**File:** `fronted/src/modules/auth/components/LoginForm.tsx`
**Line:** 32-43
**Issue:** useMemo and useEffect with function dependency causing infinite renders

```typescript
// WRONG (Current):
const memoizedValues = React.useMemo(() => {
  return { navigate, onSuccess };
}, [navigate, onSuccess]); // onSuccess changes every render

// CORRECT: Use useCallback for onSuccess or remove from dependencies
```

**Severity:** Major - Causes performance issues and potential browser crashes

### 4. **Security Issue - Insecure Data Storage**

**File:** `fronted/src/context/AuthContext.tsx`
**Line:** 57-66
**Issue:** Not clearing localStorage on logout and storing sensitive data insecurely

```typescript
// WRONG (Current):
const logout = () => {
  // Not clearing localStorage
  localStorage.setItem(
    "user_session_debug",
    JSON.stringify({
      previousToken: token, // Storing token in clear text
    })
  );
};

// CORRECT: Clear all auth data and don't store sensitive information
```

**Severity:** Critical - Security vulnerability exposing user data

### 5. **Security Issue - Missing Input Validation and Data Exposure**

**File:** `fronted/src/services/authService.ts`
**Line:** 6-8, 14, 26
**Issue:** Logging sensitive data and missing input validation

```typescript
// WRONG (Current):
console.log("Login attempt with credentials:", data); // Logging passwords
storedPassword: localStorage.getItem("temp_password"); // Storing password

// CORRECT: Never log credentials, validate inputs, don't store passwords
```

**Severity:** Critical - Exposes user credentials

## Testing Methodology

### For Backend Review:

1. **Security Focus**: Look for authentication bypass (#1), SQL injection (#3), data exposure (#4)
2. **Async Patterns**: Check for missing await/async handling (#2, #5)
3. **Data Integrity**: Look for race conditions and transaction handling (#5)
4. **Resource Management**: Check for memory leaks and cleanup (#4)

### For Frontend Review:

1. **Security Focus**: Look for XSS vulnerabilities (#2), data exposure (#4, #5)
2. **Performance**: Check for unnecessary re-renders and memory leaks (#1, #3)
3. **React Patterns**: Look for useEffect dependencies and cleanup (#1, #3)
4. **Input Handling**: Check for validation and sanitization (#5)

## Evaluation Criteria

**Senior Level Expectations:**

- Should identify at least 8/10 issues
- Should correctly categorize severity levels
- Should provide specific fix suggestions
- Should understand the broader security and performance implications

**Time Allocation:**

- Backend Review: 45-60 minutes
- Frontend Review: 45-60 minutes
- Total: 90-120 minutes

## Answer Key Summary

| File                      | Issue Type         | Severity | Key Concept             |
| ------------------------- | ------------------ | -------- | ----------------------- |
| auth.service.ts (L77)     | Logic Inversion    | Critical | Authentication Security |
| magazine.service.ts (L84) | Missing Await      | Major    | Async/Promise Handling  |
| user.service.ts (L157)    | SQL Injection      | Blocker  | Input Sanitization      |
| auth.service.ts (L111)    | Memory Leak        | Major    | Resource Management     |
| user.service.ts (L78)     | Race Condition     | Major    | Concurrency Control     |
| AuthContext.tsx (L28)     | Memory Leak        | Major    | React useEffect Cleanup |
| toastUtils.ts (L11)       | XSS Vulnerability  | Critical | HTML Sanitization       |
| LoginForm.tsx (L32)       | Infinite Re-render | Major    | React Optimization      |
| AuthContext.tsx (L57)     | Insecure Storage   | Critical | Data Security           |
| authService.ts (L6)       | Data Exposure      | Critical | Logging Security        |
