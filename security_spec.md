# Medprep with Ranu — Firestore Security Specification

## 1. Data Invariants
- Every student profile in `/users/{userId}` contains PII (`email`) and may only be read, created, or updated by `request.auth.uid == userId` with a verified email.
- Mock test attempts in `/testAttempts/{attemptId}` are owned by `ownerId == request.auth.uid`, strictly scoped on `list` queries, and immutable after creation.
- Study planner tasks in `/studyTasks/{taskId}` and progress markers in `/studyProgress/{progressId}` belong strictly to `ownerId == request.auth.uid`.
- Doubt forum posts in `/doubts/{doubtId}` contain zero PII (only `authorName`), allow public reading of valid threads (`subject in ['Biology', 'Physics', 'Chemistry']`), and require verified authentication for writes.
- Answers under `/doubts/{doubtId}/answers/{answerId}` verify that the parent doubt exists and atomically increment `answerCount` on `/doubts/{doubtId}`.
- Upvotes under `/doubts/{doubtId}/upvotes/{userId}` enforce `userId == request.auth.uid` and atomically adjust `upvoteCount` on `/doubts/{doubtId}` by `+1` or `-1`.
- All timestamps (`createdAt`, `updatedAt`) strictly equal `request.time`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user profile read**: User B attempts `get /users/{userA}`.
2. **Shadow field on profile update**: User A updates `/users/{userA}` with extra `{ isAdmin: true }`.
3. **Spoofed mock test ownerId**: User A creates `/testAttempts/t1` with `ownerId: userB`.
4. **Tampering with submitted test score**: User A attempts `update /testAttempts/t1` changing `totalScore` from 420 to 720.
5. **Unbounded weakTopics array**: User A creates `/users/{userA}` with `weakTopics` of 15 items (max 10).
6. **Client-forged timestamp**: User A creates `/studyTasks/k1` with `createdAt: '2020-01-01T00:00:00Z'`.
7. **Unverified email write**: Unverified user attempts `create /doubts/d1`.
8. **ID poisoning**: User A creates `/doubts/invalid$id!with*badchars` (>128 chars or non-alphanumeric).
9. **Blanket upvote manipulation**: User B updates `/doubts/d1` setting `upvoteCount: 9999`.
10. **Orphaned answer creation**: User A creates `/doubts/nonexistent_doubt/answers/a1`.
11. **Value poisoning on study task**: User A updates `/studyTasks/k1` setting `durationMinutes: 99999`.
12. **Author impersonation on doubt delete**: User B attempts `delete /doubts/{doubtByA}`.
