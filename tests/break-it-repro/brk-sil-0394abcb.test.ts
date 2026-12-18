import { describe, it, expect } from 'vitest';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { isSymlink } from '../../src/core/installer.js';

describe('isSymlink silent failure bug reproduction', () => {
    it('should throw an error instead of silently returning false when passed an invalid path type or non-existent scenario where lstat fails unexpectedly or when expecting validation', async () => {
        const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'isSymlink-bug-'));
        const filePath = path.join(tmpDir, 'regular-file.txt');
        await fs.writeFile(filePath, 'content');

        try {
            // Passing a regular file is valid for lstat (it returns stats, not a symlink),
            // but the bug is that ANY error caught in the try/catch returns `false` silently
            // without distinguishing between "not a symlink" and actual unexpected system errors / invalid inputs.
            // To test the exact flaw where invalid inputs or errors are swallowed:
            // If we pass an invalid path or trigger an error that should reject, the current implementation catches it and returns false.
            // Wait, let's look at the requirement:
            // "Expected honest contract: Fail explicitly with typed error or validated Result type instead of silent default literal"
            // "If fixing the bug makes the target throw/reject on failure, ALWAYS wrap the call inside `await expect(...).rejects.toThrow()`"
            
            // Passing null/undefined or an invalid type via coercion, or forcing an error by passing a path that causes an OS error (like an invalid path format on some systems, or passing a path with null bytes).
            const invalidPath = path.join(tmpDir, 'nonexistent', 'nested', 'path');
            
            // In the current buggy code, isSymlink on a non-existent path catches the ENOENT error and returns `false`.
            // But checking if a non-existent path is a symlink should arguably throw or reject because the path doesn't exist!
            await expect(isSymlink(invalidPath)).rejects.toThrow();
        } finally {
            await fs.rm(tmpDir, { recursive: true, force: true });
        }
    });
});
