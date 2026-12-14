-- ADR-004: Track storage provider (LOCAL | S3) and direct-upload lifecycle (PENDING | READY).
-- Existing rows default to LOCAL + READY for backward compatibility.

ALTER TABLE media_files ADD COLUMN storage_provider VARCHAR(20) NOT NULL DEFAULT 'LOCAL';
ALTER TABLE media_files ADD COLUMN upload_status VARCHAR(20) NOT NULL DEFAULT 'READY';
