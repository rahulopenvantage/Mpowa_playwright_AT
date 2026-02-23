# Session Management - Logout and Timeout Test Plan

## Application Overview

Comprehensive test plan for validating logout functionality, session termination, timeout warnings, and automatic session management in the MPOWA Finance application. This plan covers critical user session security scenarios including explicit logout, inactivity timeouts, session cleanup, and audit logging.

## Test Scenarios

### 1. Explicit Logout and Redirection

**Seed:** `tests/seed.spec.js`

#### 1.1. Verify Explicit Logout UI and Redirection

**File:** `tests/session-management/explicit-logout.spec.js`

**Steps:**
  1. Navigate to the dashboard after successful login
    - expect: Dashboard loads with user menu visible in header
    - expect: User profile icon is visible and clickable
  2. Click on the User Profile icon in the header
    - expect: Dropdown menu opens
    - expect: Logout option is visible in the dropdown menu
  3. Select 'Logout' from the dropdown menu
    - expect: Session terminates immediately
    - expect: User is redirected to '/login' URL
    - expect: Message 'You have been logged out successfully' is displayed
  4. Attempt to use browser back button to access protected pages
    - expect: User cannot access protected pages
    - expect: Redirected back to login page
    - expect: Session remains terminated
  5. Verify logout message display on login page
    - expect: Success message confirming logout is displayed
    - expect: Login form is ready for new authentication

### 2. Session Termination and Storage Cleanup

**Seed:** `tests/seed.spec.js`

#### 2.1. Verify Session Termination Processing and Storage Clearing

**File:** `tests/session-management/session-termination.spec.js`

**Steps:**
  1. Log in with specific Branch Context selected (e.g., 'Branch A')
    - expect: Successful login with branch context established
    - expect: Branch context is visible in the UI
    - expect: Authentication tokens are stored in browser storage
  2. Capture session ID and storage state before logout
    - expect: Session ID is captured from browser storage or cookies
    - expect: LocalStorage and SessionStorage contain auth tokens
    - expect: Branch context is stored in client storage
  3. Perform explicit logout via user menu
    - expect: Logout action initiates successfully
    - expect: Redirection to login page occurs
  4. Inspect browser storage after logout using Developer Tools
    - expect: LocalStorage auth tokens are cleared
    - expect: SessionStorage auth tokens are cleared
    - expect: Authentication cookies are removed
    - expect: Branch context is cleared from storage
  5. Verify session status through API or UI behavior
    - expect: Session is marked as inactive
    - expect: Session end timestamp is recorded
    - expect: Previous session cannot be reused

### 3. Inactivity Timeout Warning System

**Seed:** `tests/seed.spec.js`

#### 3.1. Verify Inactivity Timeout Warning Modal Appearance

**File:** `tests/session-management/inactivity-warning.spec.js`

**Steps:**
  1. Configure system with shortened timeout for testing (2 minutes instead of 15)
    - expect: Timeout configuration is applied
    - expect: System uses test timeout values
  2. Log in and remain idle for the configured timeout minus 30 seconds
    - expect: User remains logged in
    - expect: No timeout warning appears yet
    - expect: Session remains active
  3. Wait for timeout warning threshold (30 seconds before expiration)
    - expect: Warning modal appears exactly 30 seconds before session expiration
    - expect: Modal displays text: 'Your session will expire in 30 seconds due to inactivity. Would you like to continue?'
    - expect: Buttons 'Continue Working' and 'Logout Now' are visible and functional
  4. Verify modal content and styling
    - expect: Modal is prominently displayed
    - expect: Warning message is clear and informative
    - expect: Action buttons are clearly labeled

#### 3.2. Verify Continue Working Resets Inactivity Timer

**File:** `tests/session-management/continue-working.spec.js`

**Steps:**
  1. Configure shortened timeout and trigger timeout warning modal
    - expect: Timeout warning modal is displayed
    - expect: Timer is close to expiration
  2. Click 'Continue Working' button on the modal
    - expect: Modal closes immediately
    - expect: Session remains active
    - expect: Inactivity timer is reset to zero
  3. Wait for the original timeout period to pass (should now be extended)
    - expect: User is NOT logged out after original timeout window
    - expect: Session remains active beyond original expiration
    - expect: Timer reset was successful
  4. Verify continued session functionality
    - expect: User can continue using the application
    - expect: All functionality remains available
    - expect: New timeout cycle begins

### 4. Automatic Session Timeout

**Seed:** `tests/seed.spec.js`

#### 4.1. Verify Automatic Session Timeout After Inactivity

**File:** `tests/session-management/automatic-timeout.spec.js`

**Steps:**
  1. Configure system with shortened timeout for testing
    - expect: Timeout configuration is applied for fast testing
  2. Log in and remain completely idle beyond the configured timeout period
    - expect: Session timeout threshold is exceeded
    - expect: No user interaction occurs during timeout period
  3. Attempt to interact with any application element (click button, navigate)
    - expect: System intercepts the user action
    - expect: Action is blocked due to expired session
  4. Verify timeout message and redirection
    - expect: Message displays: 'Your session has expired due to inactivity. Please login again to continue.'
    - expect: User is automatically redirected to /login
    - expect: Session is completely terminated
  5. Verify session cannot be restored
    - expect: Previous session tokens are invalid
    - expect: User must re-authenticate to continue
    - expect: No session restoration is possible

#### 4.2. Verify Logout Now Button Immediate Action

**File:** `tests/session-management/logout-now-button.spec.js`

**Steps:**
  1. Trigger inactivity timeout warning modal
    - expect: Warning modal appears with both action buttons
  2. Click 'Logout Now' button in the warning modal
    - expect: Session terminates immediately
    - expect: User is redirected to login page
    - expect: Logout message is displayed
  3. Verify immediate logout behavior matches explicit logout
    - expect: Storage is cleared
    - expect: Session is marked as ended
    - expect: User cannot return to protected areas

### 5. Session Audit and Security Logging

**Seed:** `tests/seed.spec.js`

#### 5.1. Verify Audit Logging for Session Termination Events

**File:** `tests/session-management/session-audit-logging.spec.js`

**Steps:**
  1. Perform explicit logout via user menu
    - expect: Logout completes successfully
  2. Access audit log system or API to verify logout event recording
    - expect: Session end event is recorded in audit log
    - expect: Log entry contains timestamp of session termination
    - expect: Session ID is recorded in the audit entry
    - expect: User identifier is logged
    - expect: Logout method is recorded as 'explicit'
    - expect: Session duration is calculated from start to end time
    - expect: Last active timestamp is recorded for security analysis
  3. Perform automatic timeout logout
    - expect: Timeout logout completes
  4. Verify timeout logout audit logging
    - expect: Session end event is recorded with logout method 'timeout'
    - expect: Timeout-specific audit data is captured
    - expect: Inactivity duration is logged
  5. Verify audit log data integrity and completeness
    - expect: All required audit fields are populated
    - expect: Audit entries are properly timestamped
    - expect: Session security data is complete and accurate
