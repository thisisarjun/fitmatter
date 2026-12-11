-- Existing hashes were made with 100,000 PBKDF2 iterations; they move to the lower count at next sign-in.
ALTER TABLE users ADD COLUMN password_iterations INTEGER NOT NULL DEFAULT 100000;
