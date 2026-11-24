# Private CV Storage Architecture & Concurrency Locking Specification

**Document Version:** 1.0.0  
**Effective Date:** 2026-11-24  
**Target Module:** `apps/api/src/cvs` (`CvStorageService`, `CvsService`)  
**Related Epics / Issues:** [CM-044], [CM-046], [CM-030] (#44, #46, #30)

---

## 1. Overview & Security Scope

Candidate Curriculum Vitae (CV) documents contain sensitive personal identifiable information (PII), including home addresses, phone numbers, educational credentials, and employment history. CareerMatch AI treats all CV attachments as **Tier 1 Confidential Data**.

Under no circumstances are CV files served from public cloud storage buckets (e.g., public S3/GCS URLs) or public web server directories. All files are encrypted/restricted in private storage and accessed exclusively through authenticated, role-authorized API streams.

---

## 2. Filesystem Storage Hardening & POSIX Invariants

`CvStorageService` interacts with the host filesystem using low-level POSIX primitives:

```typescript
const handle = await open(
  this.path(key),
  constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY | constants.O_NOFOLLOW,
  0o600,
);
```

### Defense Invariants

| Flag / Mode | Invariant Standard | Security Threat Neutralized |
| :--- | :--- | :--- |
| **`O_CREAT | O_EXCL`** | Atomic creation; fails immediately if file already exists. | Race condition overwriting or clobbering existing candidate resumes. |
| **`O_NOFOLLOW`** | Never follows symbolic links. | Symlink traversal attacks aimed at overwriting arbitrary system files. |
| **`0o600` Mode** | Read/write exclusively by the API process owner (`rw-------`). | Multi-user / container process snooping and unauthorized local access. |
| **`handle.sync()`** | Flushes kernel page cache buffers directly to persistent media. | Incomplete writes or file corruption upon unexpected container recycling. |
| **UUID Key Regex** | `^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$` | Directory traversal via malicious filename characters (`../`, `\`, `/`). |

---

## 3. Atomic Dual-Write Cleanup on Rollback

When a candidate uploads a CV:
1. `storage.write(key, buffer)` persists the raw bytes to the private directory.
2. An ACID database transaction attempts to record the `Cv` entity and produce an immutable `AuditLog` entry.
3. **Rollback Compensation Invariant:** If the database transaction fails (e.g., quota exceeded, foreign key violation, deadlock), `CvsService` automatically catches the exception and unlinks the uncommitted storage key (`await this.storage.remove(key)`), preventing orphaned disk clutter.

---

## 4. Concurrency Locking & Race Condition Prevention

### Active AI Analysis Conflict Protection

Candidates cannot delete a CV while background AI extraction or semantic parsing is actively computing:

```typescript
const active = await tx.cvAnalysis.count({
  where: { cvId: id, status: { in: ['QUEUED', 'PROCESSING'] } },
});
if (active) throw new ConflictException({ code: 'CV_ANALYSIS_IN_PROGRESS' });
```

### Download vs Delete Race Condition Defense

In high-concurrency environments, a candidate might initiate CV deletion while an employer is actively downloading the file.

`CvsService.download` implements a **Double-Checked Ownership Pattern**:
1. First check: `const cv = await this.owned(userId, id);` (Verifies ownership and active state).
2. Disk read: `bytes = await this.storage.read(cv.storageKey, cv.sizeBytes);`
3. Second check: `await this.owned(userId, id);`
   - *Invariant:* If a deletion transaction was committed while the storage read was in progress, the second ownership check raises `404 Not Found`, guaranteeing deleted bytes are never returned over the wire.
