import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Command } from 'commander';
import { registerShowCommand } from '../../src/cli/commands/show.js';
import * as coreModule from '../../src/core/index.js';
import * as qualityModule from '../../src/core/quality.js';

vi.mock('../../src/core/index.js', async (importOriginal) => {
    const actual = await importOriginal<typeof coreModule>();
    return {
        ...actual,
        discoverSkills: vi.fn(),
        loadSkill: vi.fn(),
        listSkillResources: vi.fn(),
    };
});

vi.mock('../../src/core/quality.js', async (importOriginal) => {
    const actual = await importOriginal<typeof qualityModule>();
    return {
        ...actual,
        assessQuality: vi.fn(),
    };
});

describe('registerShowCommand error propagation', () => {
    let program: Command;
    let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
    let processExitSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        program = new Command();
        registerShowCommand(program);
        consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        processExitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
            throw new Error('process.exit called');
        }) as any);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('propagates or handles quality assessment failure correctly instead of silent catch', async () => {
        const mockSkills = [
            { name: 'test-skill', path: '/fake/path/to/skill' }
        ];
        const mockSkillObj = {
            metadata: {
                name: 'Test Skill',
                description: 'A test skill'
            },
            path: '/fake/path/to/skill',
            body: 'line1\nline2'
        };
        const mockResources = {
            scripts: [],
            references: [],
            assets: []
        };

        vi.mocked(coreModule.discoverSkills).mockResolvedValue(mockSkills as any);
        vi.mocked(coreModule.loadSkill).mockResolvedValue(mockSkillObj as any);
        vi.mocked(coreModule.listSkillResources).mockResolvedValue(mockResources as any);
        
        const qError = new Error('Quality assessment internal failure');
        vi.mocked(qualityModule.assessQuality).mockRejectedValue(qError);

        // When assessQuality throws an error, the bug silently swallows it in catch {}
        // An honest implementation should either reject or handle it visibly.
        // The test asserts that assessQuality failure is not silently swallowed.
        await expect(program.parseAsync(['node', 'test', 'show', 'test-skill'])).rejects.toThrow();
    });
});
