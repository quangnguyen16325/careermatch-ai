
# Student Navigation Flow

## 1. Authentication Flow

Login -> Dashboard

Register -> Email Verification -> Login

Forgot Password -> Reset Password -> Login

## 2. Profile Flow

Dashboard -> Student Profile -> Edit Profile

Student Profile -> Skill Editor

## 3. CV Flow

Dashboard -> CV Management -> CV Upload

CV Upload -> CV Analysis Progress

CV Analysis Progress -> Extracted Skills

## 4. Job Flow

Dashboard -> Job Search -> Job Filters

Job Search -> Job Detail -> Match Explanation

Job Detail -> Apply -> Application Confirmation

## 5. Application Flow

Dashboard -> Application Tracking

Application Tracking -> Interview Responses

## 6. Notification Flow

Dashboard -> Notification Inbox

Notification Inbox -> Notification Detail

## 7. Navigation Rules

- Protected Student screens require authentication.
- Unauthenticated users are redirected to Login.
- Students can access the main modules through navigation.
- Match Score is informational and does not make
  automatic hiring decisions.


## 8. Executable prototype

Open [wireframes/index.html](wireframes/index.html) and use the screen index or primary actions. ST-14 Saved jobs is a view variant; ST-16 Apply opens a native confirmation dialog and confirms to ST-18; ST-18 Withdraw opens its confirmation; ST-19 responses confirm before returning to tracking. ST-20 opens the related application or invitation. The prototype performs no real server mutations. See [verified desktop/mobile evidence](wireframes/README.md).
